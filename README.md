# Recomendador de videojuegos

Recomienda juegos según lo que jugaste y te explica por qué. El diseño completo está en [docs/arquitectura.md](docs/arquitectura.md).

## Arrancar

Hace falta Node 24 y Docker.

```powershell
npm install
Copy-Item apps/api/.env.example apps/api/.env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
npm run db:up
npm run db:migrate
npm run db:generate -w @recomendador/api
npm run db:seed
npm run dev
```

El tercer comando genera un valor para `JWT_SECRET`: pegalo en `apps/api/.env` antes de seguir.

Y en otra terminal, la web:

```powershell
npm run dev:web
```

La web queda en http://localhost:5173 y le pide los datos a la API. La API queda en http://localhost:3001 y la documentación en http://localhost:3001/docs. PostgreSQL usa el puerto 5433.

`db:seed` carga 30 juegos de ejemplo, sin portadas ni puntajes reales.

## Catálogo real (IGDB)

1. Creá una aplicación en https://dev.twitch.tv/console/apps (la cuenta de Twitch necesita verificación en dos pasos).
2. Poné el Client ID y el Client Secret en `apps/api/.env`.
3. Corré el sync:

| Comando | Qué hace |
|---|---|
| `npm run sync` | Importa los 3000 juegos más votados |
| `npm run sync -- --limit 500` | Lo mismo, con otra cantidad |
| `npm run sync -- --search "hollow knight"` | Importa juegos por nombre |
| `npm run sync -- --remap` | Recalcula las features después de editar `taxonomy.ts`, sin descargar nada |

La API guarda el catálogo en memoria hasta 10 minutos para recomendar: después de un sync, reiniciala para ver los cambios enseguida.

## Verificar

```powershell
npm run typecheck
npm test
```

Los tests usan una base aparte (`recomendador_test`), que se crea sola.
