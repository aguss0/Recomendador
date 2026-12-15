import {
  activitySearchSchema,
  libraryCreateSchema,
  librarySearchSchema,
  libraryUpdateSchema,
  slugSchema,
} from '@recomendador/contracts';
import { Router } from 'express';
import { requireSession, sessionUserId } from '../auth/session.ts';
import type { LibraryService } from './library.service.ts';

export function libraryRoutes(service: LibraryService): Router {
  const router = Router();
  router.use(['/me/library', '/me/activity'], requireSession);

  router.get('/me/library', async (req, res) => {
    res.json(await service.search(sessionUserId(res), librarySearchSchema.parse(req.query)));
  });

  router.post('/me/library', async (req, res) => {
    res.status(201).json(await service.add(sessionUserId(res), libraryCreateSchema.parse(req.body)));
  });

  router.patch('/me/library/:slug', async (req, res) => {
    const slug = slugSchema.parse(req.params.slug);
    res.json(await service.update(sessionUserId(res), slug, libraryUpdateSchema.parse(req.body)));
  });

  router.delete('/me/library/:slug', async (req, res) => {
    await service.remove(sessionUserId(res), slugSchema.parse(req.params.slug));
    res.status(204).end();
  });

  router.get('/me/activity', async (req, res) => {
    const { limit } = activitySearchSchema.parse(req.query);
    res.json({ items: await service.activity(sessionUserId(res), limit) });
  });

  return router;
}
