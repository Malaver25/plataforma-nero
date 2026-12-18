import { ErrorApi } from '../../../http/errores.js';
import { exigirPermiso, type ServicioAutenticacion } from '../../autenticacion/servicio.js';
import type { EdicionInterfaz } from './validaciones.js';
import * as repo from './repositorio.js';

const denegado = () => new ErrorApi(403, 'ACCESO_DENEGADO', 'Acceso no permitido.');

export class ServicioPersonalizacion {
  constructor(private auth: ServicioAutenticacion) {}

  inicio(sesion: string | undefined, correlacion: string) {
    return this.auth.conSesion(sesion, correlacion, async (tx, usuario) => {
      if (usuario.ambito !== 'empresarial' || !usuario.empresaId || !usuario.membresiaId) throw denegado();
      const { paneles, indicadores } = await repo.leer(tx, usuario.empresaId);
      return { paneles, indicadores };
    });
  }

  consultar(sesion: string | undefined, correlacion: string) {
    return this.auth.enEmpresa(sesion, correlacion, 'personalizacion.consultar', repo.leer);
  }

  editar(sesion: string | undefined, correlacion: string, datos: EdicionInterfaz) {
    return this.auth.enEmpresa(sesion, correlacion, 'personalizacion.consultar', async (tx, empresa, usuario) => {
      exigirPermiso(usuario, 'personalizacion.editar');
      if (!sesion || usuario.membresiaId !== datos.membresiaId) throw denegado();
      const resultado = await repo.guardar(tx, sesion, correlacion, datos);
      if (resultado === 'conflicto') throw new ErrorApi(409, 'VERSION_DESACTUALIZADA', 'Las preferencias cambiaron. Actualiza la vista.');
      if (resultado !== 'ok') throw denegado();
      return repo.leer(tx, empresa);
    });
  }
}
