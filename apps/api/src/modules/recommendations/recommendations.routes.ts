import {
  feedbackSchema,
  previewRequestSchema,
  recommendationsQuerySchema,
  slugSchema,
} from '@recomendador/contracts';
import { Router } from 'express';
import { requireSession, sessionUserId } from '../auth/session.ts';
import type { RecommendationsService } from './recommendations.service.ts';

export function recommendationsRoutes(service: RecommendationsService): Router {
  const router = Router();

  router.post('/recommendations/preview', async (req, res) => {
    res.json(await service.preview(previewRequestSchema.parse(req.body)));
  });

  router.get('/me/recommendations', requireSession, async (req, res) => {
    const { limit } = recommendationsQuerySchema.parse(req.query);
    res.json(await service.forUser(sessionUserId(res), limit));
  });

  router.put('/me/feedback/:slug', requireSession, async (req, res) => {
    const { type } = feedbackSchema.parse(req.body);
    await service.saveFeedback(sessionUserId(res), slugSchema.parse(req.params.slug), type);
    res.status(204).end();
  });

  router.delete('/me/feedback/:slug', requireSession, async (req, res) => {
    await service.deleteFeedback(sessionUserId(res), slugSchema.parse(req.params.slug));
    res.status(204).end();
  });

  return router;
}
