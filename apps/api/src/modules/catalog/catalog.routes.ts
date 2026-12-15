import { gameSearchSchema, slugSchema } from '@recomendador/contracts';
import { Router } from 'express';
import type { CatalogService } from './catalog.service.ts';

export function catalogRoutes(service: CatalogService): Router {
  const router = Router();

  router.get('/games', async (req, res) => {
    res.json(await service.search(gameSearchSchema.parse(req.query)));
  });

  router.get('/games/:slug', async (req, res) => {
    res.json(await service.detail(slugSchema.parse(req.params.slug)));
  });

  router.get('/filters', async (_req, res) => {
    res.json(await service.filters());
  });

  return router;
}
