import type { Request, RequestHandler } from 'express';
import { parseCookie } from 'cookie';
import type { Configuracion } from '../config.js';
import { ErrorApi } from './errores.js';

export function tokenSesion(req: Request, config: Configuracion) {
  const nombre = config.NODE_ENV === 'production' ? '__Host-aytana_session' : 'aytana_session';
  const header = req.headers.cookie ?? '';
  if (header.length > 8192 || header.split(';').filter(part => part.trim().startsWith(`${nombre}=`)).length > 1) throw new ErrorApi(401, 'NO_AUTORIZADO', 'Credenciales o sesión no válidas.');
  try { return parseCookie(header)[nombre]; } catch { return undefined; }
}

export function protegerCsrf(config: Configuracion): RequestHandler {
  return (req, _res, next) => {
    if (req.method !== 'GET' && (!config.origins.includes(req.get('Origin') ?? '') || req.get('X-AYTANA-CSRF') !== '1' || !req.is('application/json'))) {
      next(new ErrorApi(403, 'CSRF_DENEGADO', 'Solicitud no permitida.')); return;
    }
    next();
  };
}
