import { z } from 'zod';
import { bajaRegistro, type OperacionEstructura } from '../validaciones.js';
const texto = (max: number) => z.string().trim().max(max).regex(/^[^\p{Cc}]*$/u);
const opcional = (max = 120) => texto(max).nullable().transform(v => v || null);
const camposSede = z.strictObject({
  membresiaId: z.uuid(),
  denominacion: texto(120).min(1).transform(v => v.replace(/\s+/g, ' ')),
  acronimo: opcional(), direccion: opcional(250), localidad: opcional(), provincia: opcional(), pais: opcional(),
});
export const altaSede = camposSede.partial({ acronimo: true, direccion: true, localidad: true, provincia: true, pais: true });
export const edicionSede = camposSede.extend({ version: bajaRegistro.shape.version });
export type OperacionSede = OperacionEstructura<z.infer<typeof altaSede>, z.infer<typeof edicionSede>>;
