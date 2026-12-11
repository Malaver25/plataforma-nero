import { z } from 'zod';
export const correoSchema = z.string().trim().email().max(254).transform(v => v.toLowerCase());
export const contrasenaSchema = z.string().min(1).max(256);
export const loginSchema = z.object({
  correo: correoSchema,
  contrasena: contrasenaSchema,
  ambito: z.enum(['empresarial', 'global']).default('empresarial'),
}).strict();
export type EntradaLogin = z.infer<typeof loginSchema>;
