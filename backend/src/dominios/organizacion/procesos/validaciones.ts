import { z } from 'zod';
import { bajaRegistro, type OperacionEstructura } from '../validaciones.js';

export const altaProceso = z.strictObject({
  membresiaId: z.uuid(),
  nombre: z.string().trim().min(1).max(120).regex(/^[^\p{Cc}]*$/u).transform(v => v.replace(/\s+/g, ' ')),
  sedeId: z.uuid(),
  tipo: z.enum(['estrategico', 'operativo', 'apoyo']),
  descripcion: z.string().trim().max(2000).refine(v => !v.includes('\0')).nullable().transform(v => v || null),
});
export const edicionProceso = altaProceso.extend({ version: bajaRegistro.shape.version });
export type OperacionProceso = OperacionEstructura<z.infer<typeof altaProceso>, z.infer<typeof edicionProceso>>;
