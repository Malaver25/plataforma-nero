import { emitKeypressEvents } from 'node:readline';
import type { ReadStream, WriteStream } from 'node:tty';
import { ErrorInicial } from './validaciones.js';

// Un único propietario de stdin durante todas las preguntas; nunca mezclar con readline.question.
export function crearEntrada(input: ReadStream = process.stdin, output: WriteStream = process.stdout) {
  if (!input.isTTY || !output.isTTY) throw new ErrorInicial('TERMINAL_REQUERIDA', 'Se requiere una terminal interactiva, sin tuberías ni redirecciones.');
  const rawAnterior = input.isRaw;
  const fluiaAnterior = input.readableFlowing === true;
  let cerrada = false;
  let ignorarLF = false;
  let pendiente: { caracteres: string[]; secreto: boolean; resolve: (valor: string) => void; reject: (error: ErrorInicial) => void } | undefined;
  const cerrar = () => {
    if (cerrada) return;
    cerrada = true;
    input.off('keypress', tecla);
    input.off('end', cancelar);
    input.off('close', cancelar);
    input.off('error', cancelar);
    const actual = pendiente; pendiente = undefined;
    if (actual) {
      actual.caracteres.fill('');
      actual.reject(new ErrorInicial('CANCELADO', 'Entrada cancelada; no se inició el aprovisionamiento.'));
    }
    try { input.setRawMode(rawAnterior); }
    finally { if (fluiaAnterior) input.resume(); else input.pause(); }
  };
  const cancelar = () => { output.write('\n'); cerrar(); };
  const tecla = (texto: string | undefined, key: { name?: string; ctrl?: boolean; meta?: boolean }) => {
    if (key.ctrl && ['c', 'd', 'z'].includes(key.name ?? '')) { cancelar(); return; }
    // PowerShell/ConPTY y el pegado pueden entregar CRLF en uno o dos bloques.
    if (ignorarLF && key.name === 'enter') { ignorarLF = false; return; }
    ignorarLF = key.name === 'return';
    const actual = pendiente;
    if (!actual) return; // No convertir un pegado multilínea en respuestas futuras.
    if (key.name === 'return' || key.name === 'enter') {
      pendiente = undefined;
      const valor = actual.caracteres.join(''); actual.caracteres.fill('');
      output.write('\n'); actual.resolve(actual.secreto ? valor : valor.trim()); return;
    }
    if (key.name === 'backspace') {
      if (actual.caracteres.pop() !== undefined && !actual.secreto) output.write('\b \b');
      return;
    }
    if (key.ctrl || key.meta || !texto || /[\u0000-\u001f\u007f]/.test(texto)) return;
    // Mismo máximo que la validación de contraseña (unidades UTF-16).
    if (actual.caracteres.join('').length + texto.length > (actual.secreto ? 256 : 1024)) { cancelar(); return; }
    actual.caracteres.push(...texto);
    if (!actual.secreto) output.write(texto);
  };
  emitKeypressEvents(input);
  input.on('keypress', tecla);
  input.on('end', cancelar); input.on('close', cancelar); input.on('error', cancelar);
  try { input.setRawMode(true); input.resume(); } catch { cerrar(); throw new ErrorInicial('TERMINAL_REQUERIDA', 'No se pudo preparar la terminal.'); }
  return {
    preguntar(etiqueta: string, secreto = false): Promise<string> {
      if (cerrada) return Promise.reject(new ErrorInicial('CANCELADO', 'La entrada interactiva está cerrada.'));
      if (pendiente) return Promise.reject(new ErrorInicial('ENTRADA_OCUPADA', 'Debe finalizar la pregunta anterior.'));
      return new Promise((resolve, reject) => { pendiente = { caracteres: [], secreto, resolve, reject }; output.write(etiqueta); });
    },
    cerrar,
  };
}

export async function leerSecreto(etiqueta: string, input: ReadStream = process.stdin, output: WriteStream = process.stdout): Promise<string> {
  const entrada = crearEntrada(input, output);
  try { return await entrada.preguntar(etiqueta, true); } finally { entrada.cerrar(); }
}
