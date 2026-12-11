import { z } from 'zod';
import { inicialSchema } from '../../administracion/validaciones.js';
// Reutiliza solo validaciones del CLI; nunca su conexion ni mecanismo de inicializacion.
export const altaEmpresa = inicialSchema.shape.empresa.unwrap().extend({
  nombreComercial: z.string().trim().max(160).transform(v => v || null).nullable().default(null),
}).strict();
export type AltaEmpresa = z.infer<typeof altaEmpresa>;
export const consultaEmpresas = z.object({
  buscar: z.string().trim().max(160).default(''),
  estado: z.enum(['pendiente', 'activa', 'inactiva']).optional(),
  pagina: z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().max(10000)).default(1),
  limite: z.string().regex(/^[1-9]\d*$/).transform(Number).pipe(z.number().int().max(100)).default(20),
}).strict();
export const identificadorEmpresa = z.object({ id: z.uuid() }).strict();
export const consultaDetalle = z.object({}).strict();
export type ConsultaEmpresas = z.infer<typeof consultaEmpresas>;
// DTO de salida explicito: descarta cualquier campo que no pertenezca al catalogo.
export const empresaAdministrativa = z.object({
  id: z.uuid(), razonSocial: z.string(), nombreComercial: z.string().nullable(),
  ruc: z.string(), estado: z.enum(['pendiente', 'activa', 'inactiva']),
  monedaBase: z.string(), zonaHoraria: z.string(), fechaCreacion: z.string(),
});
export const resultadoEmpresas = z.object({ empresas: z.array(empresaAdministrativa), total: z.number().int().nonnegative() });
