import type { Configuracion } from '../../config.js';

export interface MensajeInvitacion {
  invitacionId: string;
  destinatario: string;
  secreto: string;
  expira: Date;
}
// El adaptador recibe secretos solo en memoria y nunca los registra.
export interface MensajeRecuperacion {
  recuperacionId: string;
  destinatario: string;
  secreto: string;
  expira: Date;
}
export interface EntregaSecretos<T> {
  enviar(mensaje: T): Promise<void>;
  verificar?(): Promise<void>;
}
export type EntregaInvitaciones = EntregaSecretos<MensajeInvitacion>;
export type EntregaRecuperaciones = EntregaSecretos<MensajeRecuperacion>;
export function esPruebaLocal(config: Configuracion) {
  const url = new URL(config.APP_DATABASE_URL);
  return config.NODE_ENV === 'test' && url.pathname === '/aytana_test' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
}
// No se instancia desde server.ts. Solo se inyecta explícitamente en pruebas.
export class EntregaMemoria<T extends MensajeInvitacion | MensajeRecuperacion = MensajeInvitacion> implements EntregaSecretos<T> {
  #mensajes = new Map<string, T>();
  constructor(config: Configuracion) {
    if (!esPruebaLocal(config)) throw new Error('Entrega simulada permitida únicamente en aytana_test local.');
  }
  async enviar(mensaje: T) { this.#mensajes.set('invitacionId' in mensaje ? mensaje.invitacionId : mensaje.recuperacionId, { ...mensaje }); }
  retirar(id: string) { const mensaje = this.#mensajes.get(id); this.#mensajes.delete(id); return mensaje; }
  limpiar() { this.#mensajes.clear(); }
}
