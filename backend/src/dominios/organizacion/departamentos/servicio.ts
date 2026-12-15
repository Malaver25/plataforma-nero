import type { ConsultaListado } from '../validaciones.js';
import { ErrorApi } from '../../../http/errores.js';
import { exigirPermiso, type ServicioAutenticacion } from '../../autenticacion/servicio.js';
import type { Identidad, Transaccion } from '../../autenticacion/repositorio.js';
import type { OperacionDepartamento } from './validaciones.js';
import * as repo from './repositorio.js';

const ausente = () => new ErrorApi(404, 'DEPARTAMENTO_NO_DISPONIBLE', 'Departamento no disponible.');
async function ficha(tx: Transaccion, empresaId: string, id: string) {
  const departamento = await repo.detalle(tx, empresaId, id);
  if (!departamento) throw ausente();
  return { departamento };
}
export class ServicioDepartamentos {
  constructor(private auth: ServicioAutenticacion) {}

  private autorizado<T>(sesion: string | undefined, correlacion: string, fn: (tx: Transaccion, empresa: string, usuario: Identidad) => Promise<T>) {
    return this.auth.enEmpresa(sesion, correlacion, 'departamentos.consultar', (tx, empresa, usuario) => {
      exigirPermiso(usuario, 'sedes.consultar');
      exigirPermiso(usuario, 'procesos.consultar');
      return fn(tx, empresa, usuario);
    });
  }
  opciones(sesion: string | undefined, correlacion: string) {
    return this.autorizado(sesion, correlacion, (tx, empresa, usuario) => {
      if (!usuario.permisos.includes('departamentos.crear')) exigirPermiso(usuario, 'departamentos.editar');
      return repo.opciones(tx, empresa);
    });
  }
  listar(sesion: string | undefined, correlacion: string, consulta: ConsultaListado) {
    return this.autorizado(sesion, correlacion, (tx, empresa) => repo.listar(tx, empresa, consulta));
  }
  detalle(sesion: string | undefined, correlacion: string, id: string) {
    return this.autorizado(sesion, correlacion, (tx, empresa) => ficha(tx, empresa, id));
  }
  guardar(sesion: string | undefined, correlacion: string, op: OperacionDepartamento) {
    return this.autorizado(sesion, correlacion, async (tx, empresa, usuario) => {
      exigirPermiso(usuario, 'departamentos.' + op.accion);
      const denegado = new ErrorApi(403, 'ACCESO_DENEGADO', 'Acceso no permitido.');
      if (!sesion || usuario.membresiaId !== op.datos.membresiaId) throw denegado;
      const { resultado, departamento_id } = await repo.escribir(tx, sesion, op, correlacion);
      switch (resultado) {
        case 'ausente': throw ausente();
        case 'duplicado': throw new ErrorApi(409, 'DEPARTAMENTO_DUPLICADO', 'Ya existe un departamento con ese nombre en la sede.');
        case 'sede': throw new ErrorApi(400, 'SEDE_INVALIDA', 'Selecciona una sede disponible.');
        case 'proceso': throw new ErrorApi(400, 'PROCESO_INVALIDO', 'Selecciona un proceso de la sede.');
        case 'responsable': throw new ErrorApi(400, 'RESPONSABLE_INVALIDO', 'Selecciona un responsable activo.');
        case 'padre': throw new ErrorApi(400, 'SUPERIOR_INVALIDO', 'Selecciona un superior de la sede.');
        case 'ciclo': throw new ErrorApi(400, 'CICLO', 'El superior formaría una referencia circular.');
        case 'dependencias': throw new ErrorApi(409, 'DEPARTAMENTO_VINCULADO', 'Reasigna los subdepartamentos antes de eliminar o cambiar de sede.');
        case 'conflicto': throw new ErrorApi(409, 'VERSION_DESACTUALIZADA', 'El departamento cambió. Actualiza el listado.');
        case 'invalido': throw new ErrorApi(400, 'ENTRADA_INVALIDA', 'Datos de departamento no válidos.');
        case 'ok':
          if (!departamento_id) throw denegado;
          return op.accion === 'eliminar' ? null : ficha(tx, empresa, departamento_id);
        default: throw denegado;
      }
    });
  }
}
