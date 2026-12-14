import nodemailer from 'nodemailer';
import { z } from 'zod';
import type { Configuracion } from '../config.js';
import type { EntregaSecretos, MensajeInvitacion, MensajeRecuperacion } from '../dominios/invitaciones/entrega.js';
import { plantilla } from './plantillas.js';

type Mensaje = MensajeInvitacion | MensajeRecuperacion;

export class EntregaSmtp implements EntregaSecretos<Mensaje> {
  private readonly transporte;
  private readonly remitente;
  private readonly base: string;

  constructor(private readonly config: Configuracion) {
    const opciones = config.mailpit;
    if (!opciones || config.NODE_ENV === 'production') throw new Error('Correo local no autorizado.');
    this.remitente = { name: 'AYTANA', address: opciones.SMTP_FROM };
    this.base = opciones.ACTIVATION_BASE_URL;
    this.transporte = nodemailer.createTransport({
      host: opciones.SMTP_HOST, port: opciones.SMTP_PORT, secure: false,
      logger: false, debug: false, disableFileAccess: true, disableUrlAccess: true,
      connectionTimeout: 3000, greetingTimeout: 3000, socketTimeout: 5000,
    });
  }

  autorizado(config: Configuracion) {
    return this.config === config && config.NODE_ENV !== 'production' && !!config.mailpit;
  }

  async verificar() {
    try { await this.transporte.verify(); }
    catch { throw new Error('Correo local no disponible.'); }
  }

  async enviar(mensaje: Mensaje) {
    try {
      const address = z.email().parse(mensaje.destinatario);
      const resultado = await this.transporte.sendMail({
        from: this.remitente, to: { name: '', address }, ...plantilla(mensaje, this.base),
      });
      if (resultado.accepted.length !== 1) throw new Error();
    } catch {
      // El error SMTP puede contener destinatario, comandos o contenido del mensaje.
      throw new Error('Entrega SMTP no confirmada.');
    }
  }
}
