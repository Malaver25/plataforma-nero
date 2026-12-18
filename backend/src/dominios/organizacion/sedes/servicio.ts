import type { ConsultaListado } from '../validaciones.js';
import { ErrorApi } from '../../../http/errores.js';
import { exigirPermiso, type ServicioAutenticacion } from '../../autenticacion/servicio.js';
import type { Transaccion } from '../../autenticacion/repositorio.js';
import type { OperacionSede } from './validaciones.js';
import { dependenciaEstructura } from '../repositorio.js';
import * as repo from './repositorio.js';

const ausente = () => new ErrorApi(404, 'SEDE_NO_DISPONIBLE', 'Sede no disponible.');
async function ficha(tx: Transaccion, empresaId: string, id: string, permisos: string[]) {
  const sede = await repo.detalle(tx, empresaId, id, permisos.includes('procesos.consultar'));
  if (!sede) throw ausente();
  return { sede };
}
export class ServicioSedes {
  constructor(private auth: ServicioAutenticacion) {}

  listar(sesion: string | undefined, correlacion: string, consulta: ConsultaListado) {
    return this.auth.enEmpresa(sesion, correlacion, 'sedes.consultar', (tx, empresa, usuario) =>
      repo.listar(tx, empresa, consulta, usuario.permisos.includes('procesos.consultar')));
  }
  detalle(sesion: string | undefined, correlacion: string, id: string) {
    return this.auth.enEmpresa(sesion, correlacion, 'sedes.consultar', (tx, empresa, usuario) => ficha(tx, empresa, id, usuario.permisos));
  }
  guardar(sesion: string | undefined, correlacion: string, op: OperacionSede) {
    return this.auth.enEmpresa(sesion, correlacion, 'sedes.consultar', async (tx, empresa, usuario) => {
      exigirPermiso(usuario, 'sedes.' + op.accion);
      const denegado = new ErrorApi(403, 'ACCESO_DENEGADO', 'Acceso no permitido.');
      if (!sesion || usuario.membresiaId !== op.datos.membresiaId) throw denegado;
      if (op.accion === 'eliminar') {
        const sede = await repo.detalle(tx, empresa, op.id, false);
        if (!sede) throw ausente();
        if (sede.conActivos) throw new ErrorApi(409, 'ACTIVOS_VINCULADOS',
          'No se puede archivar la sede mientras tenga activos sin archivar. Reasígnalos o desvincúlalos primero.');
      }
      const { resultado, sede_id } = await repo.escribir(tx, sesion, op, correlacion).catch(dependenciaEstructura);
      switch (resultado) {
        case 'ausente': throw ausente();
        case 'duplicada': throw new ErrorApi(409, 'SEDE_DUPLICADA', 'Ya existe una sede con esa denominación.');
        case 'dependencias': throw new ErrorApi(409, 'SEDE_VINCULADA', 'Hay procesos o puestos vinculados a esta sede.');
        case 'conflicto': throw new ErrorApi(409, 'VERSION_DESACTUALIZADA', 'La sede cambió. Actualiza el listado.');
        case 'invalido': throw new ErrorApi(400, 'ENTRADA_INVALIDA', 'Datos de sede no válidos.');
        case 'ok':
          if (!sede_id) throw denegado;
          return op.accion === 'eliminar' ? null : ficha(tx, empresa, sede_id, usuario.permisos);
        default: throw denegado;
      }
    });
  }
}
