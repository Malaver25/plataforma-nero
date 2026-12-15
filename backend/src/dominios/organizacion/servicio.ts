import type { Transaccion } from '../autenticacion/repositorio.js';
import { exigirPermiso, ServicioAutenticacion } from '../autenticacion/servicio.js';
import type { EdicionOrganizacion } from './validaciones.js';
import { ErrorApi } from '../../http/errores.js';
import * as repositorio from './repositorio.js';

async function ficha(tx: Transaccion, empresaId: string) {
  const empresa = await repositorio.consultar(tx, empresaId);
  if (!empresa) throw new ErrorApi(403, 'ACCESO_DENEGADO', 'Organización no disponible.');
  return { organizacion: empresa };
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
      return ficha(tx, usuario.empresaId);
    });
  }
}
