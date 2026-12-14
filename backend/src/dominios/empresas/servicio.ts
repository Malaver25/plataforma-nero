import type { PrismaClient } from '../../generated/prisma/client.js';
import { ErrorApi } from '../../http/errores.js';
import { ServicioAutenticacion, exigirPermiso } from '../autenticacion/servicio.js';
import { consultar, crear } from './repositorio.js';
import type { ConsultaEmpresas, AltaEmpresa } from './validaciones.js';
export class ServicioEmpresas {
  private auth: ServicioAutenticacion;
  constructor(private db: PrismaClient, ttl: number) { this.auth = new ServicioAutenticacion(db, ttl); }
  async autorizar(secreto: string | undefined, correlacion: string, permiso: 'empresas.consultar' | 'empresas.crear' = 'empresas.consultar') {
    const usuario = await this.auth.actual(secreto, correlacion);
    if (usuario.ambito !== 'global') throw new ErrorApi(403, 'ACCESO_DENEGADO', 'Acceso no permitido.');
    exigirPermiso(usuario, permiso);
    return usuario.cuentaId;
  }
  async crear(secreto: string, datos: AltaEmpresa, correlacion: string) {
    const resultado = await this.db.$transaction(tx => crear(tx, secreto, datos, correlacion));
    if ('error' in resultado) throw new ErrorApi(409, resultado.error, 'No se pudo crear la empresa: RUC o correo ya registrados. La reutilización de cuentas existentes no está habilitada.');
    return resultado;
  }
  async consultar(secreto: string, filtro: ConsultaEmpresas, id: string | null = null) {
    // SQL revalida sesion y permiso: no depende de los GUC ni de la autorizacion anterior.
    const resultado = await this.db.$transaction(tx => consultar(tx, secreto, filtro, id));
    if (id) {
      if (!resultado.empresas[0]) throw new ErrorApi(404, 'NO_ENCONTRADO', 'Recurso no disponible.');
      return { empresa: resultado.empresas[0], administradorInicial: 'administradorInicial' in resultado ? resultado.administradorInicial : null };
    }
    return { ...resultado, pagina: filtro.pagina, limite: filtro.limite };
  }
}
