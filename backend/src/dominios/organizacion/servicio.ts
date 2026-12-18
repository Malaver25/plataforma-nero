import type { Identidad, Transaccion } from '../autenticacion/repositorio.js';
import { exigirPermiso, ServicioAutenticacion } from '../autenticacion/servicio.js';
import type { ConfiguracionEmpresa, EdicionOrganizacion } from './validaciones.js';
import { ErrorApi } from '../../http/errores.js';
import * as repositorio from './repositorio.js';

async function ficha(tx: Transaccion, empresaId: string, usuario: Identidad) {
  const empresa = await repositorio.consultar(tx, empresaId);
  if (!empresa) throw new ErrorApi(403, 'ACCESO_DENEGADO', 'Organización no disponible.');
  if (!usuario.permisos.includes('sedes.consultar')) return { organizacion: empresa };
  const totalSedes = await tx.sede.count({ where: { empresa_id: empresaId, archivado_en: null } });
  const totalProcesos = usuario.permisos.includes('procesos.consultar')
    ? await tx.proceso.count({ where: { empresa_id: empresaId, archivado_en: null } }) : undefined;
  const totalDepartamentos = totalProcesos !== undefined && usuario.permisos.includes('departamentos.consultar')
    ? await tx.departamento.count({ where: { empresa_id: empresaId, archivado_en: null } }) : undefined;
  const totalActivos = usuario.permisos.includes('activos.consultar')
    ? await tx.activo.count({ where: { empresa_id: empresaId, archivado_en: null } }) : undefined;
  return { organizacion: { ...empresa, totalSedes, totalProcesos, totalDepartamentos, totalActivos } };
}

async function configuracionActual(tx: Transaccion, empresaId: string) {
  const organizacion = await repositorio.consultar(tx, empresaId, true);
  if (!organizacion) throw new ErrorApi(403, 'ACCESO_DENEGADO', 'Organización no disponible.');
  return { organizacion };
}

export class ServicioOrganizacion {
  constructor(private auth: ServicioAutenticacion) {}

  consultar(sesion: string | undefined, correlacion: string) {
    return this.auth.enEmpresa(sesion, correlacion, 'organizacion.consultar', ficha);
  }

  configuracion(sesion: string | undefined, correlacion: string) {
    return this.auth.enEmpresa(sesion, correlacion, 'organizacion.consultar', async (tx, empresa, usuario) => {
      exigirPermiso(usuario, 'organizacion.configurar');
      if (!usuario.membresiaId || !await repositorio.administradorInicial(tx, empresa, usuario.membresiaId))
        throw new ErrorApi(403, 'ACCESO_DENEGADO', 'Acceso no permitido.');
      return configuracionActual(tx, empresa);
    });
  }

  editar(sesion: string | undefined, correlacion: string, datos: EdicionOrganizacion | ConfiguracionEmpresa) {
    return this.auth.conSesion(sesion, correlacion, async (tx, usuario) => {
      const denegado = new ErrorApi(403, 'ACCESO_DENEGADO', 'Acceso no permitido.');
      if (!sesion || usuario.ambito !== 'empresarial' || !usuario.empresaId || usuario.membresiaId !== datos.membresiaId) throw denegado;
      exigirPermiso(usuario, 'organizacion.consultar');
      const configurar = 'actividad' in datos;
      exigirPermiso(usuario, configurar ? 'organizacion.configurar' : 'organizacion.editar');
      const resultado = configurar
        ? await repositorio.configurar(tx, sesion, datos, correlacion)
        : await repositorio.editar(tx, sesion, datos, correlacion);
      if (resultado === 'conflicto') throw new ErrorApi(409, 'VERSION_DESACTUALIZADA', 'Recarga la ficha antes de editar.');
      if (resultado === 'invalido') throw new ErrorApi(400, 'ENTRADA_INVALIDA', 'Datos no válidos.');
      if (resultado !== 'ok') throw denegado;
      if (configurar) return configuracionActual(tx, usuario.empresaId);
      return ficha(tx, usuario.empresaId, usuario);
    });
  }
}
