import { loginSchema, registerSchema } from '@recomendador/contracts';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AppError } from '../../shared/errors.ts';
import type { AuthService } from './auth.service.ts';
import { endSession, requireSession, sessionUserId, startSession } from './session.ts';

const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 10;

export function authRoutes(service: AuthService): Router {
  const router = Router();

  const limitFailures = rateLimit({
    windowMs: WINDOW_MS,
    limit: MAX_FAILURES,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new AppError(429, 'TOO_MANY_ATTEMPTS', 'Demasiados intentos. Probá de nuevo en unos minutos'));
    },
  });

  router.post('/auth/register', limitFailures, async (req, res) => {
    const { userId, account } = await service.register(registerSchema.parse(req.body));
    await startSession(res, userId);
    res.status(201).json(account);
  });

  router.post('/auth/login', limitFailures, async (req, res) => {
    const { userId, account } = await service.login(loginSchema.parse(req.body));
    await startSession(res, userId);
    res.json(account);
  });

  router.post('/auth/logout', (_req, res) => {
    endSession(res);
    res.status(204).end();
  });

  router.get('/me', requireSession, async (_req, res) => {
    res.json(await service.account(sessionUserId(res)));
  });

  return router;
}
