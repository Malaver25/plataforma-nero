import type { ConsultaListado } from '../validaciones.js';
import { ErrorApi } from '../../../http/errores.js';
import { exigirPermiso, type ServicioAutenticacion } from '../../autenticacion/servicio.js';
import type { Identidad, Transaccion } from '../../autenticacion/repositorio.js';
import type { OperacionActivo } from './validaciones.js';
import * as repo from './repositorio.js';

const ausente = () => new ErrorApi(404, 'ACTIVO_NO_DISPONIBLE', 'Activo no disponible.');
async function ficha(tx: Transaccion, empresaId: string, id: string) {
  const activo = await repo.detalle(tx, empresaId, id);
  if (!activo) throw ausente();
  return { activo };
}
export class ServicioActivos {
  constructor(private auth: ServicioAutenticacion) {}

  private autorizado<T>(sesion: string | undefined, correlacion: string, fn: (tx: Transaccion, empresa: string, usuario: Identidad) => Promise<T>) {
    return this.auth.enEmpresa(sesion, correlacion, 'activos.consultar', (tx, empresa, usuario) => {
      exigirPermiso(usuario, 'sedes.consultar');
      return fn(tx, empresa, usuario);
    });
  }
  opciones(sesion: string | undefined, correlacion: string) {
    return this.autorizado(sesion, correlacion, (tx, empresa, usuario) => {
      if (!usuario.permisos.includes('activos.crear')) exigirPermiso(usuario, 'activos.editar');
      return repo.opciones(tx, empresa);
    });
  }
  listar(sesion: string | undefined, correlacion: string, consulta: ConsultaListado) {
    return this.autorizado(sesion, correlacion, (tx, empresa) => repo.listar(tx, empresa, consulta));
  }
  detalle(sesion: string | undefined, correlacion: string, id: string) {
    return this.autorizado(sesion, correlacion, (tx, empresa) => ficha(tx, empresa, id));
  }
  guardar(sesion: string | undefined, correlacion: string, op: OperacionActivo) {
    return this.autorizado(sesion, correlacion, async (tx, empresa, usuario) => {
      exigirPermiso(usuario, 'activos.' + op.accion);
      const denegado = new ErrorApi(403, 'ACCESO_DENEGADO', 'Acceso no permitido.');
      if (!sesion || usuario.membresiaId !== op.datos.membresiaId) throw denegado;
      const { resultado, activo_id } = await repo.escribir(tx, sesion, op, correlacion);
      switch (resultado) {
        case 'ausente': throw ausente();
        case 'duplicado': throw new ErrorApi(409, 'ACTIVO_DUPLICADO', 'Ya existe un activo con ese acrónimo o ID.');
        case 'sede': throw new ErrorApi(400, 'SEDE_INVALIDA', 'Selecciona una sede disponible.');
        case 'puesto': throw new ErrorApi(400, 'PUESTO_INVALIDO', 'Selecciona un puesto disponible.');
        case 'responsable': throw new ErrorApi(400, 'RESPONSABLE_INVALIDO', 'Selecciona un responsable activo.');
        case 'conflicto': throw new ErrorApi(409, 'VERSION_DESACTUALIZADA', 'El activo cambió. Actualiza el listado.');
        case 'invalido': throw new ErrorApi(400, 'ENTRADA_INVALIDA', 'Datos de activo no válidos.');
        case 'ok':
          if (!activo_id) throw denegado;
          return op.accion === 'eliminar' ? null : ficha(tx, empresa, activo_id);
        default: throw denegado;
      }
    });
  }
}
