import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { PrismaClient } from '../../generated/prisma/client.js';
import type { Configuracion } from '../../config.js';
import { ErrorApi } from '../../http/errores.js';
import { protegerCsrf } from '../../http/seguridad.js';
import { hashSecreto } from '../autenticacion/criptografia.js';
import type { EntregaRecuperaciones } from '../invitaciones/entrega.js';
import { ServicioRecuperacion } from './servicio.js';
import { confirmacionSchema, solicitudSchema } from './validaciones.js';

export function rutasRecuperacion(db: PrismaClient, config: Configuracion, entrega?: EntregaRecuperaciones) {
  const router = Router(), servicio = new ServicioRecuperacion(db, config, entrega);
  const opciones = { windowMs: config.RATE_LIMIT_WINDOW_MS, limit: config.RECOVERY_RATE_LIMIT_IP_MAX, standardHeaders: 'draft-8' as const, legacyHeaders: false,
    handler: (_req: unknown, _res: unknown, next: (e: ErrorApi) => void) => next(new ErrorApi(429, 'LIMITE_PETICIONES', 'Demasiadas solicitudes.')) };
  router.use(protegerCsrf(config));
  router.use((_req, _res, next) => { servicio.disponible(); next(); });
  router.post('/solicitar', rateLimit(opciones),
    (req, _res, next) => { req.body = solicitudSchema.parse(req.body); next(); },
    rateLimit({ ...opciones, limit: config.RECOVERY_RATE_LIMIT_ACCOUNT_MAX, keyGenerator: req => hashSecreto(solicitudSchema.parse(req.body).correo).toString('hex') }),
    async (req, res) => { res.status(202).json({ data: await servicio.solicitar(req.body, res.locals.requestId) }); });
  router.post('/confirmar', rateLimit(opciones),
    (req, _res, next) => { req.body = confirmacionSchema.parse(req.body); next(); },
    rateLimit({ ...opciones, limit: config.RECOVERY_RATE_LIMIT_ACCOUNT_MAX, keyGenerator: req => servicio.claveLimite(confirmacionSchema.parse(req.body).token) }),
    async (req, res) => { await servicio.confirmar(req.body, res.locals.requestId); res.status(204).end(); });
  return router;
}
