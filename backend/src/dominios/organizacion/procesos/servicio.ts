import type { ConsultaListado } from '../validaciones.js';
import { ErrorApi } from '../../../http/errores.js';
import { exigirPermiso, type ServicioAutenticacion } from '../../autenticacion/servicio.js';
import type { Identidad, Transaccion } from '../../autenticacion/repositorio.js';
import type { OperacionProceso } from './validaciones.js';
import { dependenciaDepartamento } from '../repositorio.js';
import * as repo from './repositorio.js';

const ausente = () => new ErrorApi(404, 'PROCESO_NO_DISPONIBLE', 'Proceso no disponible.');
async function ficha(tx: Transaccion, empresaId: string, id: string) {
  const proceso = await repo.detalle(tx, empresaId, id);
  if (!proceso) throw ausente();
  return { proceso };
}
export class ServicioProcesos {
  constructor(private auth: ServicioAutenticacion) {}

  private autorizado<T>(sesion: string | undefined, correlacion: string, fn: (tx: Transaccion, empresa: string, usuario: Identidad) => Promise<T>) {
    return this.auth.enEmpresa(sesion, correlacion, 'procesos.consultar', (tx, empresa, usuario) => {
      exigirPermiso(usuario, 'sedes.consultar');
      return fn(tx, empresa, usuario);
    });
  }
  listar(sesion: string | undefined, correlacion: string, consulta: ConsultaListado) {
    return this.autorizado(sesion, correlacion, (tx, empresa) => repo.listar(tx, empresa, consulta));
  }
  detalle(sesion: string | undefined, correlacion: string, id: string) {
    return this.autorizado(sesion, correlacion, (tx, empresa) => ficha(tx, empresa, id));
  }
  guardar(sesion: string | undefined, correlacion: string, op: OperacionProceso) {
    return this.autorizado(sesion, correlacion, async (tx, empresa, usuario) => {
      exigirPermiso(usuario, 'procesos.' + op.accion);
      const denegado = new ErrorApi(403, 'ACCESO_DENEGADO', 'Acceso no permitido.');
      if (!sesion || usuario.membresiaId !== op.datos.membresiaId) throw denegado;
      const { resultado, proceso_id } = await repo.escribir(tx, sesion, op, correlacion).catch(dependenciaDepartamento);
      switch (resultado) {
        case 'ausente': throw ausente();
        case 'duplicado': throw new ErrorApi(409, 'PROCESO_DUPLICADO', 'Ya existe un proceso con ese nombre.');
        case 'sede': throw new ErrorApi(400, 'SEDE_INVALIDA', 'Selecciona una sede disponible.');
        case 'dependencias': throw new ErrorApi(409, 'PROCESO_VINCULADO', 'Revisa los vínculos del proceso.');
        case 'conflicto': throw new ErrorApi(409, 'VERSION_DESACTUALIZADA', 'El proceso cambió. Actualiza el listado.');
        case 'invalido': throw new ErrorApi(400, 'ENTRADA_INVALIDA', 'Datos de proceso no válidos.');
        case 'ok':
          if (!proceso_id) throw denegado;
          return op.accion === 'eliminar' ? null : ficha(tx, empresa, proceso_id);
        default: throw denegado;
      }
    });
  }
}
