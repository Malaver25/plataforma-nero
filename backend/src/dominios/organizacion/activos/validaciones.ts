import { z } from 'zod';
import { bajaRegistro, type OperacionEstructura } from '../validaciones.js';

const area = z.string().max(5000).refine(v => !v.includes('\0')).nullable().transform(v => v || null);
export const altaActivo = z.strictObject({
  membresiaId: z.uuid(),
  nombre: z.string().trim().min(1).max(160).regex(/^[^\p{Cc}]*$/u),
  estado: z.enum(['Activo', 'Inactivo']),
  codigo: z.string().trim().max(5000).regex(/^[^\p{Cc}]*$/u).nullable().transform(v => v || null),
  tipo: z.enum(['Información', 'Tecnología', 'Instalación', 'Otro']).nullable(),
  clasificacion: z.enum(['Pública', 'Interna', 'Confidencial']).nullable(),
  sedeId: z.uuid().nullable(),
  puestoPropietarioId: z.uuid().nullable(),
  responsableId: z.uuid().nullable(),
  descripcion: area,
  configuracionActivo: area,
});
export const edicionActivo = altaActivo.extend({ version: bajaRegistro.shape.version });
export type OperacionActivo = OperacionEstructura<z.infer<typeof altaActivo>, z.infer<typeof edicionActivo>>;
