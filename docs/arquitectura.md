# Arquitectura y diseño

Plataforma web que recomienda videojuegos según lo que el usuario jugó, cuánto le gustó y qué tienen en común esos juegos más allá del género.

## Decisiones confirmadas (2026-12-12)

| Tema | Decisión | Motivo |
|---|---|---|
| Lenguaje | TypeScript en todo el proyecto | Contratos tipados entre front, back y DB |
| Base de datos | PostgreSQL 16 + Prisma 7 | Búsqueda difusa (`pg_trgm`), JSONB, escrituras concurrentes, sin migración al pasar a producción |
| Catálogo | IGDB como única fuente en el MVP | Es la API con datos más estructurados |
| Valoración | Entera de 1 a 10, opcional | Una escala de 100 es demasiado amplia |
| Monetización | No por ahora | Revisar los términos de IGDB antes de cambiar esto |

## Alcance del MVP

**Incluye:** registro y login, onboarding con juegos semilla, historial (CRUD), catálogo con búsqueda y filtros, recomendaciones explicadas con feedback, dashboard y Swagger UI.

**Queda para después:** filtrado colaborativo y ML, importar la biblioteca de Steam, funciones sociales, login con terceros, panel de administración, notificaciones y traducción de los datos del catálogo.

## Actores

| Actor | Responsabilidad |
|---|---|
| Visitante | Explorar el catálogo y registrarse |
| Usuario registrado | Gestionar historial, preferencias y favoritos; recibir recomendaciones y opinar sobre ellas |
| Administrador | Curar la taxonomía y lanzar sincronizaciones (por CLI en el MVP) |
| IGDB | Proveer los datos del catálogo |

## Modelo de dominio

```
User 1──N UserGame N──1 Game
User 1──N UserPlatform N──1 Platform
User 1──N UserFeaturePreference N──1 Feature
User 1──N RecommendationFeedback N──1 Game
User 1──N ActivityEvent N──0..1 Game
Game N──M Feature, Platform, Company
```

- **`Feature` unificada.** Géneros, mecánicas, temáticas, modos, estilo visual y perspectiva son una sola entidad con `category`. El algoritmo trata a todas igual y agregar una categoría no cambia las tablas.
- **`UserGame` es único por usuario y juego.** Las rejugadas quedan para después. El favorito es un atributo del registro.
- **`Game.externalTags` guarda los tags crudos de IGDB.** Si se ajusta el mapeo, las features se recalculan sin volver a descargar el catálogo.
- **El mapeo tag de IGDB → feature vive en el código** (`apps/api/src/modules/sync/taxonomy.ts`), no en una tabla: así queda versionado y se puede revisar.

## Arquitectura

```
apps/api            Express, API REST
  prisma/           esquema, migraciones y seed de desarrollo
  src/modules/      un módulo por funcionalidad: routes → service → repository
    catalog/
    auth/             cuentas y sesión
    library/          historial y actividad
    recommendations/engine/   funciones puras, sin DB ni HTTP
    sync/           GameDataProvider (interfaz) + adaptador de IGDB
  src/shared/       config, errores, cliente de DB
  src/docs/         OpenAPI 3.0 generado desde los esquemas zod
apps/web            React + Vite + Tailwind
  src/features/     auth, dashboard, library
  src/shared/       cliente de la API, formatos y componentes base
packages/contracts  esquemas zod compartidos entre front y back
```

Reglas:

- Las rutas validan y traducen HTTP, los servicios deciden y los repositories hablan con Prisma.
- El motor de recomendación no importa nada de la base ni de Express.
- El resto del sistema conoce `GameDataProvider`, nunca a IGDB directamente.

## Diseño visual

La idea es una repisa de juegos propia. Las portadas ponen el color y todo lo demás se queda callado.

- **Colores** (en `apps/web/src/styles.css`): petróleo `#12282c` de fondo, `#1b383d` para superficies, `#3a6067` para bordes y estantes, `#eef3ea` para el texto, amarillo manteca `#f6c667` solo para la acción principal y lo seleccionado.
- **Tipografía:** Anybody ancha en títulos, Schibsted Grotesk en el resto.
- **Elemento distintivo:** el juego recomendado aparece delante de los juegos del usuario que lo explican.
- **Textos:** voseo, sin mayúsculas sostenidas. Las acciones se llaman igual en el botón y en el aviso.

## Cuentas y sesión

- Contraseñas con argon2id. El email no distingue mayúsculas; el nombre de usuario tampoco.
- La sesión es un JWT de 7 días en una cookie `httpOnly` y `SameSite=Lax`. Cerrar sesión borra la cookie, pero un token copiado antes sigue valiendo hasta que vence: si hace falta cerrar todas las sesiones de una cuenta, hay que sumar una versión de sesión en `User`.
- Diez intentos fallidos en 15 minutos por IP bloquean el registro y el login. El contador vive en memoria: con más de una instancia de la API hay que moverlo a un almacenamiento compartido.
- Cada cambio del historial se guarda en la misma transacción que su evento de actividad.

## Algoritmo de recomendación (v1)

**1. Peso de cada juego del historial**

```
afinidad = rating ? (rating − 5.5) / 4.5 : 0.5
afinidad = afinidad − 0.9              si fue abandonado (mínimo −1)
peso     = afinidad × estado × recencia × favorito

estado:    PAUSED 0.6 · resto 1
recencia:  max(0.3, e^(−días / 90)); 0.5 si no hay fechas
favorito:  1.5, solo si la afinidad es positiva
```

El abandono **resta** en lugar de multiplicar por un negativo. Multiplicando, un juego abandonado y puntuado con 2 terminaba con peso positivo.

**2. Perfil.** `perfil[feature] = Σ peso × IDF(feature)`, más las preferencias explícitas. "No me interesa" suma un peso negativo chico. El IDF hace que un rasgo raro valga más que uno que tienen casi todos los juegos.

**3. Puntaje.** Similitud coseno por categoría, combinada con estos pesos:

| Mecánicas | Género | Temática | Modo | Estilo visual | Perspectiva | Calidad |
|---|---|---|---|---|---|---|
| 0.25 | 0.20 | 0.20 | 0.10 | 0.10 | 0.05 | 0.10 |

Si al candidato le faltan datos de una categoría se usa un valor neutro: no saber el estilo visual no es lo mismo que no coincidir. La calidad es un promedio bayesiano, para que un 100 con tres votos no le gane a un 90 con miles.

**4. Sagas y diversidad.** Se muestra un solo juego por saga, el mejor puntuado. Un remaster o una edición expandida cuenta como el mismo juego que su original: si jugaste uno, no se recomienda el otro. Los remakes sí cuentan como juegos distintos.

 El top se reordena con MMR para no devolver diez juegos casi iguales, con un peso chico (10%) para no meter juegos poco relevantes.

**5. Feedback.** "No me interesa" excluye el juego y aleja un poco a los parecidos. "Ya lo jugué" solo lo excluye. Si después se agrega al historial, vale lo que dice el historial.

**6. Explicación.** Sale de la misma cuenta que el puntaje: las features que más aportaron y los juegos del usuario que más se parecen al recomendado. El modo y la perspectiva suman puntaje, pero solo aparecen como motivo si no hay otro mejor.

## Fases

1. Análisis y diseño ✅
2. Backend: base, catálogo, motor, IGDB, autenticación e historial ✅
3. Frontend: acceso y dashboard ✅; faltan explorador, ficha, historial completo y onboarding
4. Recomendaciones por usuario, con feedback: API ✅, pantallas junto con la fase 3
5. Optimización, seguridad y mejoras
