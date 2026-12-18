import { z } from 'zod';
import { correoSchema } from '../autenticacion/validaciones.js';
import { altaEmpresa, consultaEmpresas } from '../empresas/validaciones.js';

export const consultaListado = consultaEmpresas.omit({ estado: true }).extend({
  buscar: z.string().trim().max(250).default('').transform(v => v.replace(/\s+/g, ' ')),
});
export const bajaRegistro = z.strictObject({ membresiaId: z.uuid(), version: z.int32().positive() });
export type ConsultaListado = z.infer<typeof consultaListado>;
export type OperacionEstructura<A, E> =
  | { accion: 'crear'; datos: A }
  | { accion: 'editar'; id: string; datos: E }
  | { accion: 'eliminar'; id: string; datos: z.infer<typeof bajaRegistro> };

export const edicionOrganizacion = z.strictObject({
  // Detecta un formulario de otra sesión. Nunca selecciona la empresa de destino.
  membresiaId: z.uuid(),
  version: z.int32().positive(),
  nombreComercial: altaEmpresa.shape.nombreComercial.removeDefault().refine(v => !v || !/\p{Cc}/u.test(v)),
  correoContacto: correoSchema.nullable(),
  telefono: z.string().trim().max(32).regex(/^\+?[0-9() .-]*[0-9][0-9() .-]*$/).nullable(),
});
export type EdicionOrganizacion = z.infer<typeof edicionOrganizacion>;

export const configuracionEmpresa = edicionOrganizacion.extend({
  actividad: z.string().trim().regex(/^[^\p{Cc}]*$/u).nullable().transform(v => v || null),
});
export type ConfiguracionEmpresa = z.infer<typeof configuracionEmpresa>;
