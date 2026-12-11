import { z } from 'zod';
import { correoSchema, contrasenaSchema } from '../autenticacion/validaciones.js';
export const solicitudSchema = z.object({ correo: correoSchema }).strict();
export const confirmacionSchema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/), contrasena: contrasenaSchema.min(15), confirmacion: contrasenaSchema.min(15) }).strict()
  .refine(v => v.contrasena === v.confirmacion, { path: ['confirmacion'], message: 'Las contraseñas no coinciden.' });
