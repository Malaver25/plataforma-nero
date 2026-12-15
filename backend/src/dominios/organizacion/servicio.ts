import type { Identidad, Transaccion } from '../autenticacion/repositorio.js';
import { exigirPermiso, ServicioAutenticacion } from '../autenticacion/servicio.js';
import type { EdicionOrganizacion } from './validaciones.js';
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
  return { organizacion: { ...empresa, totalSedes, totalProcesos, totalDepartamentos } };
}

export class ServicioOrganizacion {
  constructor(private auth: ServicioAutenticacion) {}

  consultar(sesion: string | undefined, correlacion: string) {
    return this.auth.enEmpresa(sesion, correlacion, 'organizacion.consultar', ficha);
  }

  editar(sesion: string | undefined, correlacion: string, datos: EdicionOrganizacion) {
    return this.auth.conSesion(sesion, correlacion, async (tx, usuario) => {
      const denegado = new ErrorApi(403, 'ACCESO_DENEGADO', 'Acceso no permitido.');
      if (!sesion || usuario.ambito !== 'empresarial' || !usuario.empresaId || usuario.membresiaId !== datos.membresiaId) throw denegado;
      exigirPermiso(usuario, 'organizacion.consultar');
      exigirPermiso(usuario, 'organizacion.editar');
      const resultado = await repositorio.editar(tx, sesion, datos, correlacion);
      if (resultado === 'conflicto') throw new ErrorApi(409, 'VERSION_DESACTUALIZADA', 'Recarga la ficha antes de editar.');
      if (resultado === 'invalido') throw new ErrorApi(400, 'ENTRADA_INVALIDA', 'Datos no válidos.');
      if (resultado !== 'ok') throw denegado;
      return ficha(tx, usuario.empresaId, usuario);
    });
  }
}
