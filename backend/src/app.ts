import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { randomUUID } from 'node:crypto';
import type { Configuracion } from './config.js';
import type { PrismaClient } from './generated/prisma/client.js';
import { ErrorApi, manejarError } from './http/errores.js';
import { registrar } from './http/logs.js';
import { rutasAuth } from './dominios/autenticacion/rutas.js';
import { rutasInvitaciones } from './dominios/invitaciones/rutas.js';
import type { EntregaInvitaciones, EntregaRecuperaciones } from './dominios/invitaciones/entrega.js';
import { rutasRecuperacion } from './dominios/recuperacion/rutas.js';
import { rutasEmpresas } from './dominios/empresas/rutas.js';
import { rutasOrganizacion } from './dominios/organizacion/rutas.js';
import { EntregaSmtp } from './correo/smtp.js';

export function crearApp(config: Configuracion, db: PrismaClient, entrega?: EntregaInvitaciones, recuperacion?: EntregaRecuperaciones) {
  const app = express();
  app.disable('x-powered-by'); app.set('trust proxy', false);
  app.use((_req, res, next) => {
    const inicio = Date.now(); res.locals.requestId = randomUUID();
    res.setHeader('X-Request-Id', res.locals.requestId); res.setHeader('Cache-Control', 'no-store');
    res.on('finish', () => registrar({ evento: 'http', requestId: res.locals.requestId, metodo: _req.method, estado: res.statusCode, duracionMs: Date.now() - inicio })); next();
  });
  app.use(helmet());
  app.use(cors({ credentials: true, origin(origin, callback) {
    if (!origin || config.origins.includes(origin)) callback(null, true);
    else callback(new ErrorApi(403, 'ORIGEN_DENEGADO', 'Origen no permitido.'));
  }, methods: ['GET', 'POST'], exposedHeaders: ['Retry-After'], allowedHeaders: ['Content-Type', 'X-AYTANA-CSRF'] }));
  const ipLimit = (limit: number) => rateLimit({ windowMs: config.OPERATION_WINDOW_MS, limit, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (_req, _res, next) => next(new ErrorApi(429, 'LIMITE_PETICIONES', 'Demasiadas solicitudes.')) });
  const general = ipLimit(config.RATE_LIMIT_MAX);
  const session = ipLimit(config.SESSION_IP_MAX);
  const logout = ipLimit(config.SESSION_IP_MAX);
  app.use('/api/v1', (req, res, next) => {
    const path = req.path.toLowerCase().replace(/\/$/, '');
    const limiter = path === '/auth/session' && req.method === 'GET' ? session
      : path === '/auth/logout' && req.method === 'POST' ? logout : general;
    limiter(req, res, next);
  });
  app.use(express.json({ limit: '16kb', strict: true }));
  app.get('/api/v1/health', (_req, res) => { res.json({ data: { estado: 'activo' } }); });
  app.get('/api/v1/readiness', async (_req, res) => {
    try {
      const rows = await db.$queryRaw<Array<{ rol: string; rolsuper: boolean; rolbypassrls: boolean }>>`SELECT current_user AS rol, rolsuper, rolbypassrls FROM pg_roles WHERE rolname=current_user`;
      if (rows[0]?.rol !== 'aytana_app' || rows[0].rolsuper || rows[0].rolbypassrls) throw new Error('Rol inválido');
      await db.$queryRaw`SELECT id FROM sesion LIMIT 1`;
      res.json({ data: { estado: 'listo' } });
    } catch { throw new ErrorApi(503, 'NO_DISPONIBLE', 'Servicio no disponible.'); }
  });
  app.use('/api/v1/auth', rutasAuth(db, config));
  const smtp = config.mailpit ? new EntregaSmtp(config) : undefined;
  app.use('/api/v1/invitaciones', rutasInvitaciones(db, config, entrega ?? smtp));
  // La migración 008 limita recuperación a aytana_test, incluso con buzón local.
  app.use('/api/v1/recuperacion', rutasRecuperacion(db, config, recuperacion ?? (config.NODE_ENV === 'test' ? smtp : undefined)));
  app.use('/api/v1/administracion/empresas', rutasEmpresas(db, config));
  app.use('/api/v1/organizacion', rutasOrganizacion(db, config));
  app.use((_req, _res, next) => next(new ErrorApi(404, 'NO_ENCONTRADO', 'Recurso no disponible.')));
  app.use(manejarError);
  return app;
}
