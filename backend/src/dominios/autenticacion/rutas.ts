import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { Configuracion } from '../../config.js';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { ErrorApi } from '../../http/errores.js';
import { ServicioAutenticacion } from './servicio.js';
import { controladorAuth } from './controlador.js';
export function rutasAuth(db: PrismaClient, config: Configuracion) {
  const router = Router();
  const controller = controladorAuth(new ServicioAutenticacion(db, config.SESSION_TTL_SECONDS), config);
  router.use((req, _res, next) => {
    if (req.method !== 'GET' && (!config.origins.includes(req.get('Origin') ?? '') || req.get('X-AYTANA-CSRF') !== '1' || !req.is('application/json'))) {
      next(new ErrorApi(403, 'CSRF_DENEGADO', 'Solicitud no permitida.')); return;
    }
    next();
  });
  router.post('/login', rateLimit({ windowMs: config.RATE_LIMIT_WINDOW_MS, limit: config.LOGIN_RATE_LIMIT_MAX, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (_req, _res, next) => next(new ErrorApi(429, 'LIMITE_PETICIONES', 'Demasiadas solicitudes.')) }), controller.login);
  router.get('/session', controller.actual);
  router.post('/logout', controller.logout);
  return router;
}
