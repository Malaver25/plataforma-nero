import type { Request, Response } from 'express';
import { parseCookie } from 'cookie';
import type { Configuracion } from '../../config.js';
import { ErrorApi } from '../../http/errores.js';
import { loginSchema } from './validaciones.js';
import { ServicioAutenticacion } from './servicio.js';
export function controladorAuth(servicio: ServicioAutenticacion, config: Configuracion) {
  const nombre = config.NODE_ENV === 'production' ? '__Host-aytana_session' : 'aytana_session';
  const opciones = { httpOnly: true, secure: config.NODE_ENV === 'production', sameSite: 'strict' as const, path: '/' };
  function token(req: Request) {
    const header = req.headers.cookie ?? '';
    if (header.length > 8192 || header.split(';').filter(part => part.trim().startsWith(`${nombre}=`)).length > 1) throw new ErrorApi(401, 'NO_AUTORIZADO', 'Credenciales o sesión no válidas.');
    try { return parseCookie(header)[nombre]; } catch { return undefined; }
  }
  return {
    login: async (req: Request, res: Response) => {
      const result = await servicio.login(loginSchema.parse(req.body), res.locals.requestId);
      res.cookie(nombre, result.secreto, { ...opciones, maxAge: config.SESSION_TTL_SECONDS * 1000 });
      res.json({ data: { usuario: result.usuario, expira: result.expira } });
    },
    actual: async (req: Request, res: Response) => { res.json({ data: { usuario: await servicio.actual(token(req), res.locals.requestId) } }); },
    logout: async (req: Request, res: Response) => {
      try { await servicio.logout(token(req), res.locals.requestId); }
      finally { res.clearCookie(nombre, opciones); }
      res.status(204).end();
    },
  };
}
