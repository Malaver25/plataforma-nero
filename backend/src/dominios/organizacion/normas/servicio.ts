import { ErrorApi } from '../../../http/errores.js';
import { exigirPermiso, type ServicioAutenticacion } from '../../autenticacion/servicio.js';
import type { ConsultaNormas, OperacionNorma } from './validaciones.js';
import * as repo from './repositorio.js';

const ausente = () => new ErrorApi(404,'NORMA_NO_DISPONIBLE','Norma u objetivo no disponible.');
export class ServicioNormas {
  constructor(private auth: ServicioAutenticacion) {}

  listar(sesion: string | undefined, correlacion: string, consulta: ConsultaNormas) {
    return this.auth.enEmpresa(sesion, correlacion, 'normas.consultar', (tx, empresa) =>
      repo.listar(tx, empresa, consulta));
  }

  exportar(sesion: string | undefined, correlacion: string, consulta: ConsultaNormas) {
    return this.auth.enEmpresa(sesion, correlacion, 'normas.consultar', async (tx, empresa, usuario) => {
      exigirPermiso(usuario, 'normas.exportar');
      const filas = await repo.exportar(tx, empresa, consulta);
      await tx.evento_auditoria.createMany({ data: {
        empresa_id: empresa, actor_cuenta_id: usuario.cuentaId, actor_membresia_id: usuario.membresiaId,
        accion: 'normas.exportar', resultado: 'exito', correlacion_id: correlacion,
        detalle: { cantidad: filas.length },
      } });
      return filas;
    });
  }

  detalle(sesion: string | undefined, correlacion: string, id: string) {
    return this.auth.enEmpresa(sesion, correlacion, 'normas.consultar', async (tx, empresa) => {
      const norma = await repo.detalle(tx, empresa, id);
      if (!norma) throw ausente();
      if (!sesion) throw ausente();
      return { norma, historial: await repo.historial(tx,sesion,id) };
    });
  }

  guardar(sesion: string | undefined, correlacion: string, op: OperacionNorma) {
    return this.auth.enEmpresa(sesion, correlacion, 'normas.consultar', async (tx, empresa, usuario) => {
      exigirPermiso(usuario, 'normas.' + op.accion);
      const denegado = new ErrorApi(403,'ACCESO_DENEGADO','Acceso no permitido.');
      if (!sesion || usuario.membresiaId !== op.datos.membresiaId) throw denegado;
      const { resultado, norma_id } = await repo.escribir(tx, sesion, op, correlacion);
      if (resultado === 'ausente') throw ausente();
      if (resultado === 'duplicado') throw new ErrorApi(409,'NORMA_DUPLICADA','Ya existe un registro sin archivar con el mismo nombre y tipo.');
      if (resultado === 'conflicto') throw new ErrorApi(409,'VERSION_DESACTUALIZADA','El registro cambió. Actualiza el listado.');
      if (resultado === 'invalido') throw new ErrorApi(400,'ENTRADA_INVALIDA','Datos no válidos.');
      if (resultado !== 'ok' || !norma_id) throw denegado;
      const norma = await repo.detalle(tx, empresa, norma_id);
      if (!norma) throw ausente();
      return { norma };
    });
  }
}
