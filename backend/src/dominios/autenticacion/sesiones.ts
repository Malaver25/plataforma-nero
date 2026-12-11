import { z } from 'zod';
import { ErrorApi } from '../../http/errores.js';
import { ServicioAutenticacion } from './servicio.js';
import { auditar } from './repositorio.js';

export const revocarSesionSchema = z.object({ sesionId: z.string().uuid() }).strict();
export const cerrarSesionesSchema = z.object({}).strict();

export class SesionesPropias {
  constructor(private auth: ServicioAutenticacion) {}
  listar(token: string | undefined, correlacion: string) {
    return this.auth.conSesion(token, correlacion, async (tx, usuario, actual) => {
      const [{ ahora }] = await tx.$queryRaw<Array<{ ahora: Date }>>`SELECT clock_timestamp() AS ahora`;
      const rows = await tx.sesion.findMany({ where: { cuenta_id: usuario.cuentaId, revocada_en: null, expira_en: { gt: ahora } }, select: { id: true, creada_en: true, expira_en: true, ambito: true }, orderBy: [{ creada_en: 'desc' }, { id: 'asc' }] });
      return rows.map(row => ({ id: row.id, creada: row.creada_en, expira: row.expira_en, ambito: row.ambito, actual: row.id === actual }));
    });
  }
  revocar(token: string | undefined, correlacion: string, id?: string) {
    return this.auth.conSesion(token, correlacion, async (tx, usuario, actual) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${usuario.cuentaId}, 1))`;
      const [{ ahora }] = await tx.$queryRaw<Array<{ ahora: Date }>>`SELECT clock_timestamp() AS ahora`;
      const vigente = await tx.sesion.findFirst({ where: { id: actual, cuenta_id: usuario.cuentaId, revocada_en: null, expira_en: { gt: ahora } } });
      const cuenta = await tx.cuenta.findUnique({ where: { id: usuario.cuentaId }, select: { estado: true } });
      if (!vigente || cuenta?.estado !== 'activa') throw new ErrorApi(401, 'NO_AUTORIZADO', 'Credenciales o sesión no válidas.');
      const result = await tx.sesion.updateMany({ where: { cuenta_id: usuario.cuentaId, ...(id ? { id } : {}), revocada_en: null, expira_en: { gt: ahora } }, data: { revocada_en: ahora } });
      if (id && result.count !== 1) throw new ErrorApi(404, 'SESION_NO_DISPONIBLE', 'Sesión no disponible.');
      await auditar(tx, usuario.cuentaId, id ? 'sesion.revocar' : 'sesion.cerrar_todas', 'exito', correlacion);
      return !id || id === actual;
    });
  }
}
