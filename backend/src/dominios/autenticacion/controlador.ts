import type { Request, Response } from 'express';
import type { Configuracion } from '../../config.js';
import { tokenSesion } from '../../http/seguridad.js';
import { loginSchema } from './validaciones.js';
import { ServicioAutenticacion } from './servicio.js';
import { SesionesPropias, revocarSesionSchema, cerrarSesionesSchema } from './sesiones.js';
export function controladorAuth(servicio: ServicioAutenticacion, config: Configuracion) {
  const sesiones = new SesionesPropias(servicio);
  const nombre = config.NODE_ENV === 'production' ? '__Host-aytana_session' : 'aytana_session';
  const opciones = { httpOnly: true, secure: config.NODE_ENV === 'production', sameSite: 'strict' as const, path: '/' };
  return {
    sesiones: async (req: Request, res: Response) => { res.json({ data: await sesiones.listar(tokenSesion(req, config), res.locals.requestId) }); },
    revocar: async (req: Request, res: Response) => {
      const { sesionId } = revocarSesionSchema.parse(req.body);
      if (await sesiones.revocar(tokenSesion(req, config), res.locals.requestId, sesionId)) res.clearCookie(nombre, opciones);
      res.status(204).end();
    },
    cerrarTodas: async (req: Request, res: Response) => {
      cerrarSesionesSchema.parse(req.body);
      await sesiones.revocar(tokenSesion(req, config), res.locals.requestId);
      res.clearCookie(nombre, opciones); res.status(204).end();
    },
    login: async (req: Request, res: Response) => {
      const result = await servicio.login(loginSchema.parse(req.body), res.locals.requestId);
      res.cookie(nombre, result.secreto, { ...opciones, maxAge: config.SESSION_TTL_SECONDS * 1000 });
      res.json({ data: { usuario: result.usuario, expira: result.expira } });
    },
    logout: async (req: Request, res: Response) => {
      try { await servicio.logout(tokenSesion(req, config), res.locals.requestId); }
      finally { res.clearCookie(nombre, opciones); }
      res.status(204).end();
    },
  };
}
