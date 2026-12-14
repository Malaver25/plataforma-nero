import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { PrismaClient } from '../../generated/prisma/client.js';
import type { Configuracion } from '../../config.js';
import { protegerCsrf, tokenSesion } from '../../http/seguridad.js';
import { ErrorApi } from '../../http/errores.js';
import type { EntregaInvitaciones } from './entrega.js';
import { ServicioInvitaciones } from './servicio.js';

export function rutasInvitaciones(db: PrismaClient, config: Configuracion, entrega?: EntregaInvitaciones) {
  const router = Router();
  const servicio = new ServicioInvitaciones(db, config, entrega);
  router.use(protegerCsrf(config));
  const limite = () => rateLimit({ windowMs: config.RATE_LIMIT_WINDOW_MS, limit: config.LOGIN_RATE_LIMIT_MAX, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (_req, _res, next) => next(new ErrorApi(429, 'LIMITE_PETICIONES', 'Demasiadas solicitudes.')) });
  // La vista previa tiene su propio cupo y no agota el de activación o revocación.
  router.post('/consultar', limite(), async (req, res) => {
    res.json({ data: await servicio.consultar(req.body) });
  });
  router.use(limite());
  router.post('/inicial', async (req, res) => {
    const data = await servicio.gestionar(tokenSesion(req, config), req.body, res.locals.requestId);
    res.json({ data });
  });
  router.post('/aceptar', async (req, res) => {
    await servicio.aceptar(req.body, res.locals.requestId);
    res.status(204).end();
  });
  return router;
}
