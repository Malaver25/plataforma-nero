import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
export class ErrorApi extends Error {
  constructor(public status: number, public codigo: string, mensaje: string) { super(mensaje); }
}
export const manejarError: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (res.headersSent) { _next(error); return; }
  const bodyError = error instanceof Error && 'type' in error && ['entity.parse.failed', 'entity.too.large'].includes(String(error.type));
  const known = error instanceof ErrorApi ? error : bodyError && 'type' in error && error.type === 'entity.too.large'
    ? new ErrorApi(413, 'CUERPO_DEMASIADO_GRANDE', 'Solicitud demasiado grande.') : error instanceof ZodError || bodyError
    ? new ErrorApi(400, 'ENTRADA_INVALIDA', 'Solicitud inválida.')
    : new ErrorApi(500, 'ERROR_INTERNO', 'No se pudo completar la solicitud.');
  res.status(known.status).json({ error: { codigo: known.codigo, mensaje: known.message }, requestId: res.locals.requestId });
};
