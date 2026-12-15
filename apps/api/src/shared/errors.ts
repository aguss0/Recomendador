import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '../generated/prisma/client.ts';

export class AppError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const notFound = (message: string) => new AppError(404, 'NOT_FOUND', message);

export const conflict = (code: string, message: string) => new AppError(409, code, message);
export const unauthorized = () => new AppError(401, 'UNAUTHENTICATED', 'Iniciá sesión para continuar');

const hasPrismaCode = (error: unknown, code: string) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
export const isUniqueViolation = (error: unknown) => hasPrismaCode(error, 'P2002');
export const isMissingRecord = (error: unknown) => hasPrismaCode(error, 'P2025');

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(notFound(`No existe ${req.method} ${req.path}`));
};

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ZodError) {
    const details = error.issues.map(({ path, message }) => ({ path: path.join('.'), message }));
    res.status(400).json({ error: { code: 'VALIDATION', message: 'Datos inválidos', details } });
    return;
  }
  if (error instanceof AppError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  // Errores propios de Express, como un JSON mal formado.
  if (typeof error?.status === 'number' && error.status >= 400 && error.status < 500) {
    res.status(error.status).json({ error: { code: 'BAD_REQUEST', message: 'Pedido inválido' } });
    return;
  }
  console.error(error);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Error interno' } });
};
