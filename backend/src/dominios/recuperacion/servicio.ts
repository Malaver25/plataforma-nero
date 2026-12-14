import type { PrismaClient } from '../../generated/prisma/client.js';
import type { Configuracion } from '../../config.js';
import { ErrorApi } from '../../http/errores.js';
import { registrar } from '../../http/logs.js';
import { crearSecreto, hashSecreto, hashContrasena } from '../autenticacion/criptografia.js';
import { esPruebaLocal, type EntregaRecuperaciones } from '../invitaciones/entrega.js';
import { solicitudSchema, confirmacionSchema } from './validaciones.js';
import * as repositorio from './repositorio.js';

export const respuestaSolicitud = { mensaje: 'Si la cuenta puede recuperar su contraseña, recibirá las instrucciones correspondientes.' };
export class ServicioRecuperacion {
  constructor(private db: PrismaClient, private config: Configuracion, private entrega?: EntregaRecuperaciones) {
    if (entrega && !esPruebaLocal(config)) throw new Error('Entrega no autorizada en este entorno.');
  }
  disponible() {
    if (!this.entrega || !esPruebaLocal(this.config)) throw new ErrorApi(503, 'ENTREGA_NO_DISPONIBLE', 'La recuperación no está habilitada en este entorno.');
  }
  async solicitar(entrada: unknown, correlacion: string) {
    const { correo } = solicitudSchema.parse(entrada); this.disponible();
    // Comprobar antes de consultar la identidad para responder igual ante una caída de SMTP.
    try { await this.entrega?.verificar?.(); }
    catch { throw new ErrorApi(503, 'ENTREGA_NO_DISPONIBLE', 'Correo no disponible.'); }
    const secreto = crearSecreto();
    // La respuesta es igual si no existe, está inactiva, no tiene credencial o falla la entrega.
    try {
      const row = await this.db.$transaction(tx => repositorio.solicitar(tx, correo, hashSecreto(secreto), correlacion));
      if (row) await this.entrega?.enviar({ recuperacionId: row.recuperacion_id, destinatario: correo, secreto, expira: row.expira });
    } catch {
      registrar({ evento: 'recuperacion_solicitud_fallida', requestId: correlacion });
    }
    return respuestaSolicitud;
  }
  async claveLimite(secreto: string) {
    this.disponible();
    try {
      const id = await this.db.$transaction(tx => repositorio.cuenta(tx, secreto));
      return hashSecreto(id ? `cuenta:${id}` : `token:${secreto}`).toString('hex');
    } catch { throw new ErrorApi(503, 'NO_DISPONIBLE', 'Servicio no disponible.'); }
  }
  async confirmar(entrada: unknown, correlacion: string) {
    const datos = confirmacionSchema.parse(entrada); this.disponible();
    const hash = await hashContrasena(datos.contrasena);
    try { await this.db.$transaction(tx => repositorio.confirmar(tx, datos.token, hash, correlacion)); }
    catch { throw new ErrorApi(400, 'RECUPERACION_INVALIDA', 'La recuperación no es válida o no puede completarse.'); }
  }
}
