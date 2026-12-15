import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { ErrorApi } from '../../http/errores.js';
import { crearSecreto, hashSecreto, verificarContrasena } from './criptografia.js';
import { auditar, contextoCuenta, identidad, type Identidad, type Transaccion } from './repositorio.js';
import type { EntradaLogin } from './validaciones.js';

const noAutorizado = () => new ErrorApi(401, 'NO_AUTORIZADO', 'Credenciales o sesión no válidas.');
export function exigirPermiso(usuario: Identidad, codigo: string) {
  if (!usuario.permisos.includes(codigo)) throw new ErrorApi(403, 'ACCESO_DENEGADO', 'Acceso no permitido.');
}
export class ServicioAutenticacion {
  constructor(private db: PrismaClient, private ttl: number) {}
  async login(input: EntradaLogin, correlacion: string) {
    // Lectura preautenticacion acotada al correo solicitado, en una sola conexion.
    const { cuenta, credencial } = await this.db.$transaction(async tx => {
      await contextoCuenta(tx, '');
      await tx.$queryRaw`SELECT set_config('app.login_correo', ${input.correo}, true)`;
      const cuenta = await tx.cuenta.findUnique({ where: { correo_canonico: input.correo }, select: { id: true } });
      await contextoCuenta(tx, cuenta?.id ?? '');
      const credencial = cuenta ? await tx.credencial.findUnique({ where: { cuenta_id: cuenta.id } }) : null;
      return { cuenta, credencial };
    });
    const valida = await verificarContrasena(input.contrasena, credencial?.hash_argon2id);
    const result = await this.db.$transaction(async tx => {
      await contextoCuenta(tx, cuenta?.id ?? '');
      // Serializa la emisión con recuperación: no crear sesiones con un hash obsoleto.
      if (cuenta) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${cuenta.id}, 1))`;
      // Releer hash dentro de la transacción para no aceptar una contraseña recién sustituida.
      const vigente = cuenta ? await tx.credencial.findUnique({ where: { cuenta_id: cuenta.id } }) : null;
      const usuario = valida && vigente?.hash_argon2id === credencial?.hash_argon2id && cuenta ? await identidad(tx, cuenta.id, input.ambito) : null;
      if (!usuario) { await auditar(tx, cuenta?.id ?? null, 'auth.login', 'denegado', correlacion); return null; }
      const secreto = crearSecreto();
      const [{ ahora }] = await tx.$queryRaw<Array<{ ahora: Date }>>`SELECT clock_timestamp() AS ahora`;
      const expira = new Date(ahora.getTime() + this.ttl * 1000);
      await tx.sesion.create({ data: { id: randomUUID(), cuenta_id: usuario.cuentaId, membresia_id: usuario.membresiaId, ambito: usuario.ambito, secreto_hash: hashSecreto(secreto), expira_en: expira } });
      await auditar(tx, usuario.cuentaId, 'auth.login', 'exito', correlacion);
      return { secreto, expira, usuario };
    });
    if (!result) throw noAutorizado();
    return result;
  }
  async conSesion<T>(secreto: string | undefined, correlacion: string, operacion: (tx: Transaccion, usuario: Identidad, sesionId: string) => Promise<T>): Promise<T> {
    if (!secreto || !/^[A-Za-z0-9_-]{43}$/.test(secreto)) throw noAutorizado();
    const result = await this.db.$transaction(async tx => {
      await contextoCuenta(tx, '');
      await tx.$queryRaw`SELECT set_config('app.sesion_hash', ${hashSecreto(secreto).toString('hex')}, true)`;
      const sesion = await tx.sesion.findUnique({ where: { secreto_hash: hashSecreto(secreto) } });
      const [{ ahora }] = await tx.$queryRaw<Array<{ ahora: Date }>>`SELECT clock_timestamp() AS ahora`;
      const usuario = sesion && !sesion.revocada_en && sesion.expira_en > ahora && ['global', 'empresarial'].includes(sesion.ambito)
        ? await identidad(tx, sesion.cuenta_id, sesion.ambito as 'global' | 'empresarial', sesion.membresia_id ?? undefined) : null;
      if (!usuario || !sesion) {
        await contextoCuenta(tx, sesion?.cuenta_id ?? '');
        await auditar(tx, sesion?.cuenta_id ?? null, 'auth.sesion_denegada', 'denegado', correlacion);
        return { valida: false as const };
      }
      return { valida: true as const, data: await operacion(tx, usuario, sesion.id) };
    });
    if (!result.valida) throw noAutorizado();
    return result.data;
  }
  actual(secreto: string | undefined, correlacion: string) {
    return this.conSesion(secreto, correlacion, async (_tx, usuario) => usuario);
  }
  enEmpresa<T>(secreto: string | undefined, correlacion: string, permiso: string, operacion: (tx: Transaccion, empresaId: string, usuario: Identidad) => Promise<T>) {
    return this.conSesion(secreto, correlacion, async (tx, usuario) => {
      if (!usuario.empresaId) throw new ErrorApi(403, 'ACCESO_DENEGADO', 'Acceso no permitido.');
      exigirPermiso(usuario, permiso);
      return operacion(tx, usuario.empresaId, usuario);
    });
  }
  logout(secreto: string | undefined, correlacion: string) {
    return this.conSesion(secreto, correlacion, async (tx, usuario, id) => {
      await tx.sesion.updateMany({ where: { id, revocada_en: null }, data: { revocada_en: new Date() } });
      await auditar(tx, usuario.cuentaId, 'auth.logout', 'exito', correlacion);
    });
  }
}
