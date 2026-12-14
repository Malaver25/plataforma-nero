import { z } from 'zod';
import { contrasenaSchema } from '../autenticacion/validaciones.js';

export const permisoInicial = 'empresas.invitacion_inicial';
export const gestionarSchema = z.object({ empresaId: z.string().uuid(), operacion: z.enum(['emitir', 'revocar', 'reemplazar']) }).strict();
export const consultarSchema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict();
export const aceptarSchema = consultarSchema.extend({
  contrasena: contrasenaSchema.min(15),
  confirmacion: contrasenaSchema.min(15),
}).strict().refine(v => v.contrasena === v.confirmacion, { path: ['confirmacion'], message: 'Las contraseñas no coinciden.' });
