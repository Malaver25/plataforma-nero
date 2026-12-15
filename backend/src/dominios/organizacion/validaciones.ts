import { z } from 'zod';
import { correoSchema } from '../autenticacion/validaciones.js';
import { altaEmpresa } from '../empresas/validaciones.js';

export const edicionOrganizacion = z.strictObject({
  // Detecta un formulario de otra sesión. Nunca selecciona la empresa de destino.
  membresiaId: z.uuid(),
  version: z.int32().positive(),
  nombreComercial: altaEmpresa.shape.nombreComercial.removeDefault().refine(v => !v || !/\p{Cc}/u.test(v)),
  correoContacto: correoSchema.nullable(),
  telefono: z.string().trim().max(32).regex(/^\+?[0-9() .-]*[0-9][0-9() .-]*$/).nullable(),
});
export type EdicionOrganizacion = z.infer<typeof edicionOrganizacion>;
