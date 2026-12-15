import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { buildOpenApiDocument } from './docs/openapi.ts';
import { AuthRepository } from './modules/auth/auth.repository.ts';
import { authRoutes } from './modules/auth/auth.routes.ts';
import { AuthService } from './modules/auth/auth.service.ts';
import { CatalogRepository } from './modules/catalog/catalog.repository.ts';
import { catalogRoutes } from './modules/catalog/catalog.routes.ts';
import { CatalogService } from './modules/catalog/catalog.service.ts';
import { LibraryRepository } from './modules/library/library.repository.ts';
import { libraryRoutes } from './modules/library/library.routes.ts';
import { LibraryService } from './modules/library/library.service.ts';
import { PreferencesRepository } from './modules/preferences/preferences.repository.ts';
import { preferencesRoutes } from './modules/preferences/preferences.routes.ts';
import { PreferencesService } from './modules/preferences/preferences.service.ts';
import { RecommendationsRepository } from './modules/recommendations/recommendations.repository.ts';
import { recommendationsRoutes } from './modules/recommendations/recommendations.routes.ts';
import { RecommendationsService } from './modules/recommendations/recommendations.service.ts';
import { config } from './shared/config.ts';
import type { Db } from './shared/db.ts';
import { errorHandler, notFoundHandler } from './shared/errors.ts';

export function createApp(db: Db): Express {
  const catalogRepository = new CatalogRepository(db);
  const catalog = new CatalogService(catalogRepository);
  const recommendations = new RecommendationsService(new RecommendationsRepository(db), catalogRepository);
  const auth = new AuthService(new AuthRepository(db));
  const library = new LibraryService(new LibraryRepository(db));
  const preferences = new PreferencesService(new PreferencesRepository(db));

  const app = express();
  app.use(helmet());
  app.use(cors({ origin: config.WEB_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/health', async (_req, res) => {
    await db.$queryRaw`SELECT 1`;
    res.json({ status: 'ok' });
  });

  const document = buildOpenApiDocument();
  app.get('/openapi.json', (_req, res) => void res.json(document));
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(document));

  app.use(
    '/api/v1',
    catalogRoutes(catalog),
    recommendationsRoutes(recommendations),
    authRoutes(auth),
    libraryRoutes(library),
    preferencesRoutes(preferences),
  );

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
