import type { RequestHandler, Router } from 'express';
import type { Configuracion } from '../../../config.js';
import { tokenSesion } from '../../../http/seguridad.js';
import type { ServicioAutenticacion } from '../../autenticacion/servicio.js';
import { consultaDetalle, identificadorEmpresa } from '../../empresas/validaciones.js';
import { bajaRegistro } from '../validaciones.js';
import { altaNorma, consultaNormas, editarNorma } from './validaciones.js';
import { ServicioNormas } from './servicio.js';

export function registrarNormas(router: Router, auth: ServicioAutenticacion, config: Configuracion,
  porCuenta: (limite: number) => RequestHandler) {
  const servicio = new ServicioNormas(auth);
  const lectura = porCuenta(config.COMPANY_READ_MAX);
  const escritura = () => porCuenta(config.COMPANY_CREATE_MAX);
  router.get('/normas', lectura, async (req,res) => {
    res.json({ data: await servicio.listar(tokenSesion(req,config),res.locals.requestId,consultaNormas.parse(req.query)) });
  });
  router.get('/normas/exportar', lectura, async (req,res) => {
    const filas = await servicio.exportar(tokenSesion(req,config),res.locals.requestId,consultaNormas.parse(req.query));
    const celda = (v: string) => '"' + (/^\s*[=+@-]/.test(v) ? "'" : '') + v.replaceAll('"','""') + '"';
    const csv = [['Nombre','Estado','Tipo','Descripción'], ...filas.map(f => [f.nombre,f.estado,f.tipo,f.descripcion ?? ''])]
      .map(f => f.map(celda).join(';')).join('\r\n');
    res.set('Cache-Control','no-store').attachment('aytana-organizacion-normas.csv').type('text/csv').send('\uFEFF'+csv);
  });
  for (const accion of ['archivar','restaurar'] as const) {
    router.post('/normas/:id/'+accion, escritura(), async (req,res) => {
      consultaDetalle.parse(req.query);
      const { id } = identificadorEmpresa.parse(req.params);
      const datos = bajaRegistro.parse(req.body);
      res.json({ data: await servicio.guardar(tokenSesion(req,config),res.locals.requestId,{accion,id,datos}) });
    });
  }
  router.get('/normas/:id', lectura, async (req,res) => {
    consultaDetalle.parse(req.query);
    const { id } = identificadorEmpresa.parse(req.params);
    res.json({ data: await servicio.detalle(tokenSesion(req,config),res.locals.requestId,id) });
  });
  router.post('/normas', escritura(), async (req,res) => {
    consultaDetalle.parse(req.query);
    const datos = altaNorma.parse(req.body);
    res.status(201).json({ data: await servicio.guardar(tokenSesion(req,config),res.locals.requestId,{accion:'crear',datos}) });
  });
  router.post('/normas/:id/editar', escritura(), async (req,res) => {
    consultaDetalle.parse(req.query);
    const { id } = identificadorEmpresa.parse(req.params);
    const datos = editarNorma.parse(req.body);
    res.json({ data: await servicio.guardar(tokenSesion(req,config),res.locals.requestId,{accion:'editar',id,datos}) });
  });
}
