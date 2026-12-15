import type { CookieOptions, RequestHandler, Response } from 'express';
import { SignJWT, errors, jwtVerify } from 'jose';
import { config } from '../../shared/config.ts';
import { unauthorized } from '../../shared/errors.ts';

const COOKIE = 'session';
const DURATION_S = 7 * 24 * 60 * 60;
const ALGORITHM = 'HS256';
const key = new TextEncoder().encode(config.JWT_SECRET);

/** httpOnly: el JavaScript de la página no la puede leer. lax: otros sitios no pueden usarla para escribir. */
const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: config.NODE_ENV === 'production',
  path: '/',
};

export async function startSession(res: Response, userId: number): Promise<void> {
  const token = await new SignJWT()
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${DURATION_S}s`)
    .sign(key);
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: DURATION_S * 1000 });
}

export function endSession(res: Response): void {
  res.clearCookie(COOKIE, cookieOptions);
}

export const requireSession: RequestHandler = async (req, res, next) => {
  const token: unknown = req.cookies[COOKIE];
  if (typeof token !== 'string') throw unauthorized();
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: [ALGORITHM] });
    res.locals.userId = Number(payload.sub);
  } catch (error) {
    if (error instanceof errors.JOSEError) throw unauthorized();
    throw error;
  }
  next();
};

/** Solo en rutas que pasaron por requireSession. */
export function sessionUserId(res: Response): number {
  const userId: unknown = res.locals.userId;
  if (!Number.isInteger(userId)) throw unauthorized();
  return userId as number;
}
