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

export function crearApp(config: Configuracion, db: PrismaClient) {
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
  }, methods: ['GET', 'POST'], allowedHeaders: ['Content-Type', 'X-AYTANA-CSRF'] }));
  app.use('/api/v1', rateLimit({ windowMs: config.RATE_LIMIT_WINDOW_MS, limit: config.RATE_LIMIT_MAX, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (_req, _res, next) => next(new ErrorApi(429, 'LIMITE_PETICIONES', 'Demasiadas solicitudes.')) }));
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
  app.use((_req, _res, next) => next(new ErrorApi(404, 'NO_ENCONTRADO', 'Recurso no disponible.')));
  app.use(manejarError);
  return app;
}
