import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { PrismaClient } from '../../generated/prisma/client.js';
import type { Configuracion } from '../../config.js';
import { tokenSesion, protegerCsrf } from '../../http/seguridad.js';
import { ErrorApi } from '../../http/errores.js';
import { ServicioEmpresas } from './servicio.js';
import { consultaEmpresas, consultaDetalle, identificadorEmpresa, altaEmpresa } from './validaciones.js';
export function rutasEmpresas(db: PrismaClient, config: Configuracion) {
  const router = Router(), servicio = new ServicioEmpresas(db, config.SESSION_TTL_SECONDS);
  const autorizar = (permiso: 'empresas.consultar' | 'empresas.crear'): RequestHandler => async (req, res, next) => {
    res.locals.cuentaAdministrativa = await servicio.autorizar(tokenSesion(req, config), res.locals.requestId, permiso);
    next();
  };
  const limites = (permiso: 'empresas.consultar' | 'empresas.crear' = 'empresas.consultar') => {
    const options = { windowMs: config.OPERATION_WINDOW_MS, limit: permiso === 'empresas.crear' ? config.COMPANY_CREATE_MAX : config.COMPANY_READ_MAX,
      standardHeaders: 'draft-8' as const, legacyHeaders: false,
      handler: (_req: unknown, _res: unknown, next: (error: Error) => void) => next(new ErrorApi(429, 'LIMITE_PETICIONES', 'Demasiadas solicitudes.')) };
    return [autorizar(permiso), rateLimit({ ...options, keyGenerator: (_req, res) => String(res.locals.cuentaAdministrativa) })];
  };
  const consultar = limites();
  router.post('/', protegerCsrf(config), ...limites('empresas.crear'), async (req, res) => {
    consultaDetalle.parse(req.query);
    const datos = altaEmpresa.safeParse(req.body);
    if (!datos.success) {
      const campos = Object.keys(datos.error.flatten().fieldErrors);
      res.status(400).json({ error: { codigo: 'ENTRADA_INVALIDA', mensaje: 'Revisa los campos indicados.', campos }, requestId: res.locals.requestId });
      return;
    }
    const resultado = await servicio.crear(tokenSesion(req, config)!, datos.data, res.locals.requestId);
    res.location(`/api/v1/administracion/empresas/${resultado.empresa.id}`).status(201).json({ data: resultado });
  });
  router.get('/', ...consultar, async (req, res) => {
    res.json({ data: await servicio.consultar(tokenSesion(req, config)!, consultaEmpresas.parse(req.query)) });
  });
  router.get('/:id', ...consultar, async (req, res) => {
    const { id } = identificadorEmpresa.parse(req.params); consultaDetalle.parse(req.query);
    res.json({ data: await servicio.consultar(tokenSesion(req, config)!, { buscar: '', pagina: 1, limite: 1 }, id) });
  });
  return router;
}
