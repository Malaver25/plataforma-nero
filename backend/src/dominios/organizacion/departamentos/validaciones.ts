import { z } from 'zod';
import { bajaRegistro, type OperacionEstructura } from '../validaciones.js';
import { altaProceso } from '../procesos/validaciones.js';

export const altaDepartamento = altaProceso.omit({ tipo: true }).extend({
  procesoId: z.uuid().nullable(),
  responsableId: z.uuid().nullable(),
  padreId: z.uuid().nullable(),
  estado: z.enum(['Activo', 'Inactivo']),
});
export const edicionDepartamento = altaDepartamento.extend({ version: bajaRegistro.shape.version });
export type OperacionDepartamento = OperacionEstructura<z.infer<typeof altaDepartamento>, z.infer<typeof edicionDepartamento>>;
