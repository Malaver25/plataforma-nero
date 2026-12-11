import { z } from 'zod';
import { correoSchema, contrasenaSchema } from '../dominios/autenticacion/validaciones.js';

export const inicialSchema = z.object({
  correoGlobal: correoSchema,
  contrasena: contrasenaSchema.min(15),
  empresa: z.object({
    razonSocial: z.string().trim().min(1).max(200),
    ruc: z.string().regex(/^[0-9]{11}$/),
    moneda: z.string().regex(/^[A-Z]{3}$/),
    zonaHoraria: z.string().max(100).refine(value => {
      try { new Intl.DateTimeFormat('es', { timeZone: value }); return true; } catch { return false; }
    }),
    nombreAdministrador: z.string().trim().min(1).max(200),
    correoAdministrador: correoSchema,
  }).strict().optional(),
}).strict().refine(input => !input.empresa || input.correoGlobal !== input.empresa.correoAdministrador, {
  message: 'Las cuentas global y empresarial deben ser distintas.',
});
export type EntradaInicial = z.infer<typeof inicialSchema>;

export class ErrorInicial extends Error {
  constructor(public codigo: string, mensaje: string) { super(mensaje); }
}
