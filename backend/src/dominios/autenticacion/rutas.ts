import { Router } from 'express';
import { hashSecreto } from './criptografia.js';
import { tokenSesion, protegerCsrf } from '../../http/seguridad.js';
import { rateLimit } from 'express-rate-limit';
import type { Configuracion } from '../../config.js';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { ErrorApi } from '../../http/errores.js';
import { ServicioAutenticacion } from './servicio.js';
import { controladorAuth } from './controlador.js';
export function rutasAuth(db: PrismaClient, config: Configuracion) {
  const router = Router();
  const servicio = new ServicioAutenticacion(db, config.SESSION_TTL_SECONDS);
  const controller = controladorAuth(servicio, config);
  router.use(protegerCsrf(config));
  router.post('/login', rateLimit({ windowMs: config.RATE_LIMIT_WINDOW_MS, limit: config.LOGIN_RATE_LIMIT_MAX, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (_req, _res, next) => next(new ErrorApi(429, 'LIMITE_PETICIONES', 'Demasiadas solicitudes.')) }), controller.login);
  router.get('/session', async (req, res, next) => {
    res.locals.usuario = await servicio.actual(tokenSesion(req, config), res.locals.requestId);
    next();
  }, rateLimit({ windowMs: config.OPERATION_WINDOW_MS, limit: config.SESSION_READ_MAX,
    keyGenerator: req => hashSecreto(tokenSesion(req, config)!).toString('hex'),
    standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (_req, _res, next) => next(new ErrorApi(429, 'LIMITE_PETICIONES', 'Demasiadas solicitudes.')) }),
    (_req, res) => res.json({ data: { usuario: res.locals.usuario } }));
  router.post('/logout', controller.logout);
  router.get('/sesiones', controller.sesiones);
  router.post('/sesiones/revocar', controller.revocar);
  router.post('/sesiones/cerrar-todas', controller.cerrarTodas);
  return router;
}
