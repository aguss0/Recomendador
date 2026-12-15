import { preferencesUpdateSchema } from '@recomendador/contracts';
import { Router } from 'express';
import { requireSession, sessionUserId } from '../auth/session.ts';
import type { PreferencesService } from './preferences.service.ts';

export function preferencesRoutes(service: PreferencesService): Router {
  const router = Router();

  router.get('/me/preferences', requireSession, async (_req, res) => {
    res.json(await service.get(sessionUserId(res)));
  });

  router.put('/me/preferences', requireSession, async (req, res) => {
    res.json(await service.replace(sessionUserId(res), preferencesUpdateSchema.parse(req.body)));
  });

  return router;
}
