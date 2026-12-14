import type { PrismaClient } from '../../generated/prisma/client.js';
import type { Configuracion } from '../../config.js';
import { ErrorApi } from '../../http/errores.js';
import { ServicioAutenticacion, exigirPermiso } from '../autenticacion/servicio.js';
import { crearSecreto, hashSecreto, hashContrasena } from '../autenticacion/criptografia.js';
import { aceptarSchema, consultarSchema, gestionarSchema, permisoInicial } from './validaciones.js';
import { esPruebaLocal, type EntregaInvitaciones, type MensajeInvitacion } from './entrega.js';
import * as repositorio from './repositorio.js';
import { EntregaSmtp } from '../../correo/smtp.js';

export class ServicioInvitaciones {
  private auth: ServicioAutenticacion;
  constructor(private db: PrismaClient, private config: Configuracion, private entrega?: EntregaInvitaciones) {
    this.auth = new ServicioAutenticacion(db, config.SESSION_TTL_SECONDS);
    if (entrega && !(entrega instanceof EntregaSmtp ? entrega.autorizado(config) : esPruebaLocal(config))) {
      throw new Error('Adaptador de entrega no autorizado para este entorno.');
    }
  }
  private disponible() {
    if (!this.entrega) throw new ErrorApi(503, 'ENTREGA_NO_DISPONIBLE', 'El flujo de invitaciones aún no está habilitado en este entorno.');
  }
  async gestionar(sesion: string | undefined, entrada: unknown, correlacion: string) {
    const datos = gestionarSchema.parse(entrada);
    this.disponible();
    if (!sesion) throw new ErrorApi(401, 'NO_AUTORIZADO', 'Credenciales o sesión no válidas.');
    let mensaje: MensajeInvitacion | undefined;
    try {
      const resultado = await this.auth.conSesion(sesion, correlacion, async (tx, usuario) => {
        if (usuario.ambito !== 'global') throw new ErrorApi(403, 'ACCESO_DENEGADO', 'Acceso no permitido.');
        exigirPermiso(usuario, permisoInicial);
        const secreto = crearSecreto();
        const row = await repositorio.gestionar(tx, sesion, datos.empresaId, datos.operacion, hashSecreto(secreto), correlacion);
        if (row?.invitacion_id && row.correo && row.expira) mensaje = { invitacionId: row.invitacion_id, destinatario: row.correo, secreto, expira: row.expira };
        return { invitacionId: row?.invitacion_id ?? null, expira: row?.expira ?? null };
      });
      // Solo después del commit; nunca entregar un token de una transacción fallida.
      if (mensaje) {
        try { await this.entrega?.enviar(mensaje); }
        catch {
          // No afirmar entrega. La invitación puede quedar abierta: reemplazarla con un secreto nuevo.
          throw new ErrorApi(503, 'ENTREGA_FALLIDA', 'No se confirmó la entrega. Reemita mediante reemplazo.');
        }
      }
      return resultado;
    } catch (error) {
      if (error instanceof ErrorApi) throw error;
      throw new ErrorApi(409, 'INVITACION_NO_DISPONIBLE', 'No se pudo realizar la operación de invitación.');
    } finally { mensaje = undefined; }
  }
  async consultar(entrada: unknown) {
    this.disponible();
    const { token } = consultarSchema.parse(entrada);
    const razonSocial = await this.db.$transaction(tx => repositorio.consultar(tx, token));
    if (!razonSocial) throw new ErrorApi(400, 'INVITACION_INVALIDA', 'La invitación no está disponible.');
    return { razonSocial };
  }
  async aceptar(entrada: unknown, correlacion: string) {
    const datos = aceptarSchema.parse(entrada);
    this.disponible();
    const hash = await hashContrasena(datos.contrasena);
    try {
      await this.db.$transaction(tx => repositorio.aceptar(tx, datos.token, hash, correlacion));
    } catch {
      throw new ErrorApi(400, 'INVITACION_INVALIDA', 'La invitación no es válida o no puede aceptarse.');
    }
  }
}
