import { z } from 'zod';
export const loginSchema = z.object({
  correo: z.string().trim().email().max(254).transform(v => v.toLowerCase()),
  contrasena: z.string().min(1).max(256),
  ambito: z.enum(['empresarial', 'global']).default('empresarial'),
}).strict();
export type EntradaLogin = z.infer<typeof loginSchema>;
