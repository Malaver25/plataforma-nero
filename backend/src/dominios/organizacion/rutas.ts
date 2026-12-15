import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { ErrorApi } from '../../http/errores.js';
import { consultaDetalle } from '../empresas/validaciones.js';
import { edicionOrganizacion } from './validaciones.js';
import type { Configuracion } from '../../config.js';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { protegerCsrf, tokenSesion } from '../../http/seguridad.js';
import { ServicioAutenticacion } from '../autenticacion/servicio.js';
import { ServicioOrganizacion } from './servicio.js';

export function rutasOrganizacion(db: PrismaClient, config: Configuracion) {
  const router = Router();
  const auth = new ServicioAutenticacion(db, config.SESSION_TTL_SECONDS);
  const servicio = new ServicioOrganizacion(auth);
  const porCuenta = (limit: number) => rateLimit({
    windowMs: config.OPERATION_WINDOW_MS, limit, standardHeaders: 'draft-8', legacyHeaders: false,
    keyGenerator: async (req, res) => (await auth.actual(tokenSesion(req, config), res.locals.requestId)).cuentaId,
    handler: (_req, _res, next) => next(new ErrorApi(429, 'LIMITE_PETICIONES', 'Demasiadas solicitudes.')),
  });
  router.use(protegerCsrf(config));
  router.get('/', porCuenta(config.COMPANY_READ_MAX), async (req, res) => {
    consultaDetalle.parse(req.query);
    res.json({ data: await servicio.consultar(tokenSesion(req, config), res.locals.requestId) });
  });
  router.post('/editar', porCuenta(config.COMPANY_CREATE_MAX), async (req, res) => {
    consultaDetalle.parse(req.query);
    res.json({ data: await servicio.editar(tokenSesion(req, config), res.locals.requestId, edicionOrganizacion.parse(req.body)) });
  });
  return router;
}
