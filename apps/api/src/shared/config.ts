import 'dotenv/config';
import { z } from 'zod';

const optional = z.string().trim().optional().transform((value) => value || undefined);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3001),
  WEB_ORIGIN: z.url().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(32, 'Tiene que tener al menos 32 caracteres (ver .env.example)'),
  IGDB_CLIENT_ID: optional,
  IGDB_CLIENT_SECRET: optional,
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Configuración inválida (revisá apps/api/.env):\n${z.prettifyError(parsed.error)}`);
}

export const config = parsed.data;
