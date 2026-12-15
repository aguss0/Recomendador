import { OpenAPIRegistry, OpenApiGeneratorV3, extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
import {
  accountSchema,
  activityListSchema,
  activitySearchSchema,
  feedbackSchema,
  filtersSchema,
  gameDetailSchema,
  gamePageSchema,
  gameSearchSchema,
  libraryCreateSchema,
  libraryEntrySchema,
  libraryPageSchema,
  librarySearchSchema,
  libraryUpdateSchema,
  loginSchema,
  preferencesSchema,
  preferencesUpdateSchema,
  previewRequestSchema,
  recommendationListSchema,
  recommendationsQuerySchema,
  registerSchema,
  slugSchema,
} from '@recomendador/contracts';
import { z } from 'zod';

extendZodWithOpenApi(z);

const json = (schema: z.ZodType, description: string) => ({
  description,
  content: { 'application/json': { schema } },
});

const body = (schema: z.ZodType) => ({ required: true, content: { 'application/json': { schema } } });

export function buildOpenApiDocument() {
  const registry = new OpenAPIRegistry();
  const error = registry.register(
    'Error',
    z.object({
      error: z.object({
        code: z.string(),
        message: z.string(),
        details: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
      }),
    }),
  );
  const invalid = json(error, 'Datos inválidos');
  const missing = json(error, 'No existe');
  const taken = json(error, 'Ya existe');
  const anonymous = json(error, 'Sin sesión o credenciales incorrectas');
  const limited = json(error, 'Demasiados intentos');
  const slugParams = z.object({ slug: slugSchema });
  const session = registry.registerComponent('securitySchemes', 'session', {
    type: 'apiKey',
    in: 'cookie',
    name: 'session',
  });
  const security = [{ [session.name]: [] }];

  registry.registerPath({
    method: 'get',
    path: '/games',
    tags: ['Catálogo'],
    summary: 'Buscar y filtrar juegos',
    request: { query: gameSearchSchema },
    responses: { 200: json(gamePageSchema, 'Página de resultados'), 400: invalid },
  });
  registry.registerPath({
    method: 'get',
    path: '/games/{slug}',
    tags: ['Catálogo'],
    summary: 'Ficha de un juego',
    request: { params: slugParams },
    responses: { 200: json(gameDetailSchema, 'Ficha'), 404: missing },
  });
  registry.registerPath({
    method: 'get',
    path: '/filters',
    tags: ['Catálogo'],
    summary: 'Features y plataformas disponibles para filtrar',
    responses: { 200: json(filtersSchema, 'Filtros') },
  });
  registry.registerPath({
    method: 'post',
    path: '/recommendations/preview',
    tags: ['Recomendaciones'],
    summary: 'Recomendar a partir de juegos que gustaron, sin cuenta',
    request: { body: body(previewRequestSchema) },
    responses: { 200: json(recommendationListSchema, 'Recomendaciones explicadas'), 400: invalid, 404: missing },
  });

  registry.registerPath({
    method: 'post',
    path: '/auth/register',
    tags: ['Cuenta'],
    summary: 'Crear una cuenta e iniciar sesión',
    request: { body: body(registerSchema) },
    responses: { 201: json(accountSchema, 'Cuenta creada'), 400: invalid, 409: taken, 429: limited },
  });
  registry.registerPath({
    method: 'post',
    path: '/auth/login',
    tags: ['Cuenta'],
    summary: 'Iniciar sesión',
    request: { body: body(loginSchema) },
    responses: { 200: json(accountSchema, 'Sesión iniciada'), 400: invalid, 401: anonymous, 429: limited },
  });
  registry.registerPath({
    method: 'post',
    path: '/auth/logout',
    tags: ['Cuenta'],
    summary: 'Cerrar sesión',
    responses: { 204: { description: 'Sesión cerrada' } },
  });
  registry.registerPath({
    method: 'get',
    path: '/me',
    tags: ['Cuenta'],
    summary: 'Mi cuenta',
    security,
    responses: { 200: json(accountSchema, 'Cuenta'), 401: anonymous },
  });
  registry.registerPath({
    method: 'get',
    path: '/me/library',
    tags: ['Historial'],
    summary: 'Mis juegos',
    security,
    request: { query: librarySearchSchema },
    responses: { 200: json(libraryPageSchema, 'Página de mi historial'), 400: invalid, 401: anonymous },
  });
  registry.registerPath({
    method: 'post',
    path: '/me/library',
    tags: ['Historial'],
    summary: 'Agregar un juego',
    security,
    request: { body: body(libraryCreateSchema) },
    responses: {
      201: json(libraryEntrySchema, 'Agregado'),
      400: invalid,
      401: anonymous,
      404: missing,
      409: taken,
    },
  });
  registry.registerPath({
    method: 'patch',
    path: '/me/library/{slug}',
    tags: ['Historial'],
    summary: 'Cambiar estado, fechas, valoración, comentario o favorito',
    security,
    request: { params: slugParams, body: body(libraryUpdateSchema) },
    responses: { 200: json(libraryEntrySchema, 'Actualizado'), 400: invalid, 401: anonymous, 404: missing },
  });
  registry.registerPath({
    method: 'delete',
    path: '/me/library/{slug}',
    tags: ['Historial'],
    summary: 'Quitar un juego',
    security,
    request: { params: slugParams },
    responses: { 204: { description: 'Quitado' }, 401: anonymous, 404: missing },
  });
  registry.registerPath({
    method: 'get',
    path: '/me/activity',
    tags: ['Historial'],
    summary: 'Mi actividad, de lo más nuevo a lo más viejo',
    security,
    request: { query: activitySearchSchema },
    responses: { 200: json(activityListSchema, 'Actividad'), 400: invalid, 401: anonymous },
  });

  registry.registerPath({
    method: 'get',
    path: '/me/preferences',
    tags: ['Cuenta'],
    summary: 'Mis plataformas y gustos declarados',
    security,
    responses: { 200: json(preferencesSchema, 'Preferencias'), 401: anonymous },
  });
  registry.registerPath({
    method: 'put',
    path: '/me/preferences',
    tags: ['Cuenta'],
    summary: 'Reemplazar mis preferencias (completa el onboarding)',
    security,
    request: { body: body(preferencesUpdateSchema) },
    responses: { 200: json(preferencesSchema, 'Preferencias'), 400: invalid, 401: anonymous },
  });
  registry.registerPath({
    method: 'get',
    path: '/me/recommendations',
    tags: ['Recomendaciones'],
    summary: 'Recomendaciones según mi historial, mis preferencias y mi feedback',
    security,
    request: { query: recommendationsQuerySchema },
    responses: { 200: json(recommendationListSchema, 'Recomendaciones explicadas'), 400: invalid, 401: anonymous },
  });
  registry.registerPath({
    method: 'put',
    path: '/me/feedback/{slug}',
    tags: ['Recomendaciones'],
    summary: 'Marcar "no me interesa" o "ya lo jugué"',
    security,
    request: { params: slugParams, body: body(feedbackSchema) },
    responses: { 204: { description: 'Guardado' }, 400: invalid, 401: anonymous, 404: missing },
  });
  registry.registerPath({
    method: 'delete',
    path: '/me/feedback/{slug}',
    tags: ['Recomendaciones'],
    summary: 'Deshacer el feedback',
    security,
    request: { params: slugParams },
    responses: { 204: { description: 'Deshecho' }, 401: anonymous, 404: missing },
  });

  return new OpenApiGeneratorV3(registry.definitions).generateDocument({
    openapi: '3.0.3',
    info: { title: 'API del recomendador de videojuegos', version: '0.1.0' },
    servers: [{ url: '/api/v1' }],
  });
}
