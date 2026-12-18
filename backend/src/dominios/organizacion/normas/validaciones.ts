import { z } from 'zod';
import { bajaRegistro, consultaListado } from '../validaciones.js';

const estado = z.enum(['Activa', 'Inactiva']);
export const consultaNormas = consultaListado.extend({
  estado: estado.optional(),
  orden: z.enum(['recientes','nombre','estado']).default('recientes'),
  archivados: z.enum(['true','false']).default('false').transform(v => v === 'true'),
});
export const altaNorma = z.strictObject({
  membresiaId: z.uuid(),
  nombre: z.string().trim().min(1).max(160).regex(/^[^\p{Cc}]+$/u),
  tipo: z.enum(['Norma','Objetivo']),
  estado,
  descripcion: z.string().max(5000).regex(/^[^\x00]*$/).nullable().optional(),
});
export const editarNorma = altaNorma.extend({ version: bajaRegistro.shape.version });
export type OperacionNorma =
  | { accion: 'archivar' | 'restaurar'; id: string; datos: z.infer<typeof bajaRegistro> }
  | { accion: 'crear'; datos: z.infer<typeof altaNorma> }
  | { accion: 'editar'; id: string; datos: z.infer<typeof editarNorma> };
export type ConsultaNormas = z.infer<typeof consultaNormas>;
