import { z } from 'zod';

const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

export const registerSchema = z.object({
  email: emailSchema,
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_]{3,20}$/, 'Usá de 3 a 20 letras, números o guiones bajos'),
  password: z.string().min(8, 'Usá al menos 8 caracteres').max(128),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });
export type LoginInput = z.infer<typeof loginSchema>;

/** El usuario tal como se ve a sí mismo. */
export const accountSchema = z.object({
  email: z.string(),
  username: z.string(),
  avatarUrl: z.string().nullable(),
  onboarded: z.boolean(),
  createdAt: z.iso.datetime(),
});
export type Account = z.infer<typeof accountSchema>;
