import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { ErrorApi } from '../../http/errores.js';
import { consultaDetalle, identificadorEmpresa as identificador } from '../empresas/validaciones.js';
import { ServicioPersonalizacion } from './personalizacion/servicio.js';
import { edicionInterfaz } from './personalizacion/validaciones.js';
import { registrarNormas } from './normas/rutas.js';
import { ServicioSedes } from './sedes/servicio.js';
import { altaSede, edicionSede } from './sedes/validaciones.js';
import type { z } from 'zod';
import { ServicioActivos } from './activos/servicio.js';
import { altaActivo, edicionActivo } from './activos/validaciones.js';
import { ServicioDepartamentos } from './departamentos/servicio.js';
import { altaDepartamento, edicionDepartamento } from './departamentos/validaciones.js';
import { ServicioProcesos } from './procesos/servicio.js';
import { altaProceso, edicionProceso } from './procesos/validaciones.js';
import { bajaRegistro, consultaListado, configuracionEmpresa, edicionOrganizacion, type OperacionEstructura } from './validaciones.js';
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
  router.get('/configuracion', porCuenta(config.COMPANY_READ_MAX), async (req, res) => {
    consultaDetalle.parse(req.query);
    res.json({ data: await servicio.configuracion(tokenSesion(req, config), res.locals.requestId) });
  });
  router.post('/configuracion/editar', porCuenta(config.COMPANY_CREATE_MAX), async (req, res) => {
    consultaDetalle.parse(req.query);
    res.json({ data: await servicio.editar(tokenSesion(req, config), res.locals.requestId, configuracionEmpresa.parse(req.body)) });
  });
  function registrar<A, E>(raiz: string, recurso: {
    listar: (...args: Parameters<ServicioSedes['listar']>) => Promise<unknown>;
    detalle: (...args: Parameters<ServicioSedes['detalle']>) => Promise<unknown>;
    guardar: (sesion: string | undefined, correlacion: string, op: OperacionEstructura<A, E>) => Promise<unknown>;
  }, alta: z.ZodType<A>, edicion: z.ZodType<E>) {
    router.get(raiz, porCuenta(config.COMPANY_READ_MAX), async (req, res) => {
      res.json({ data: await recurso.listar(tokenSesion(req, config), res.locals.requestId, consultaListado.parse(req.query)) });
    });
    router.get(raiz + '/:id', porCuenta(config.COMPANY_READ_MAX), async (req, res) => {
      consultaDetalle.parse(req.query);
      const { id } = identificador.parse(req.params);
      res.json({ data: await recurso.detalle(tokenSesion(req, config), res.locals.requestId, id) });
    });
    for (const accion of ['crear', 'editar', 'eliminar'] as const) {
      const ruta = accion === 'crear' ? raiz : raiz + '/:id/' + accion;
      router.post(ruta, porCuenta(config.COMPANY_CREATE_MAX), async (req, res) => {
        consultaDetalle.parse(req.query);
        const op: OperacionEstructura<A, E> = accion === 'crear' ? { accion, datos: alta.parse(req.body) }
          : accion === 'editar' ? { accion, ...identificador.parse(req.params), datos: edicion.parse(req.body) }
          : { accion, ...identificador.parse(req.params), datos: bajaRegistro.parse(req.body) };
        const data = await recurso.guardar(tokenSesion(req, config), res.locals.requestId, op);
        if (!data) { res.status(204).end(); return; }
        res.status(accion === 'crear' ? 201 : 200).json({ data });
      });
    }
  }
  const interfaz = new ServicioPersonalizacion(auth);
  router.get('/personalizacion/inicio', porCuenta(config.COMPANY_READ_MAX), async (req,res) => {
    consultaDetalle.parse(req.query);
    res.json({ data: await interfaz.inicio(tokenSesion(req,config),res.locals.requestId) });
  });
  router.get('/personalizacion', porCuenta(config.COMPANY_READ_MAX), async (req,res) => {
    consultaDetalle.parse(req.query);
    res.json({ data: await interfaz.consultar(tokenSesion(req,config),res.locals.requestId) });
  });
  router.post('/personalizacion/editar', porCuenta(config.COMPANY_CREATE_MAX), async (req,res) => {
    consultaDetalle.parse(req.query);
    res.json({ data: await interfaz.editar(tokenSesion(req,config),res.locals.requestId,edicionInterfaz.parse(req.body)) });
  });
  registrarNormas(router, auth, config, porCuenta);
  registrar('/sedes', new ServicioSedes(auth), altaSede, edicionSede);
  registrar('/procesos', new ServicioProcesos(auth), altaProceso, edicionProceso);
  const departamentos = new ServicioDepartamentos(auth);
  const activos = new ServicioActivos(auth);
  for (const [ruta, servicio] of [['/departamentos', departamentos], ['/activos', activos]] as const) {
    router.get(ruta + '/opciones', porCuenta(config.COMPANY_READ_MAX), async (req, res) => {
      consultaDetalle.parse(req.query);
      res.json({ data: await servicio.opciones(tokenSesion(req, config), res.locals.requestId) });
    });
  }
  registrar('/activos', activos, altaActivo, edicionActivo);
  registrar('/departamentos', departamentos, altaDepartamento, edicionDepartamento);
  return router;
}
