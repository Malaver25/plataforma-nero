import { randomUUID } from 'node:crypto';
import type { Prisma } from '../../generated/prisma/client.js';
export type Transaccion = Prisma.TransactionClient;
export async function contextoCuenta(tx: Transaccion, cuentaId: string) {
  await tx.$queryRaw`SELECT set_config('app.cuenta_id', ${cuentaId}, true), set_config('app.empresa_id', '', true), set_config('app.ambito', '', true), set_config('app.login_correo', '', true), set_config('app.sesion_hash', '', true)`;
}
export async function auditar(tx: Transaccion, cuentaId: string | null, accion: 'auth.login' | 'auth.logout' | 'auth.sesion_denegada' | 'sesion.revocar' | 'sesion.cerrar_todas', resultado: 'exito' | 'denegado', correlacion: string) {
  // Sin RETURNING: el rol no puede leer eventos globales de otras cuentas.
  await tx.evento_auditoria.createMany({ data: { id: randomUUID(), actor_cuenta_id: cuentaId, accion, resultado, correlacion_id: correlacion, detalle: {} } });
}
export async function identidad(tx: Transaccion, cuentaId: string, ambito: 'global' | 'empresarial', membresiaId?: string) {
  await contextoCuenta(tx, cuentaId);
  const cuenta = await tx.cuenta.findUnique({ where: { id: cuentaId }, select: { estado: true, correo: true } });
  if (cuenta?.estado !== 'activa') return null;
  await tx.$queryRaw`SELECT set_config('app.ambito', ${ambito}, true)`;
  if (ambito === 'global') {
    const roles = await tx.cuenta_rol_global.findMany({ where: { cuenta_id: cuentaId }, select: { rol_global_id: true } });
    const activos = await tx.rol_global.findMany({ where: { id: { in: roles.map(r => r.rol_global_id) }, activo: true }, select: { id: true } });
    if (!activos.length) return null;
    const grants = await tx.rol_global_permiso.findMany({ where: { rol_global_id: { in: activos.map(r => r.id) } }, select: { permiso_id: true } });
    const permisos = await tx.permiso.findMany({ where: { id: { in: grants.map(g => g.permiso_id) }, ambito: 'global' }, select: { codigo: true } });
    return { cuentaId, ambito, empresaId: null, membresiaId: null, permisos: permisos.map(p => p.codigo) };
  }
  const m = await tx.membresia.findFirst({ where: { cuenta_id: cuentaId, estado: 'activa', ...(membresiaId ? { id: membresiaId } : {}) } });
  if (!m) return null;
  const empresa = await tx.empresa.findUnique({ where: { id: m.empresa_id }, select: { estado: true, razon_social: true } });
  const persona = await tx.persona.findUnique({ where: { id: m.persona_id, empresa_id: m.empresa_id }, select: { estado: true, nombre: true, apellidos: true } });
  const rol = await tx.rol_empresarial.findUnique({ where: { id: m.rol_empresarial_id, empresa_id: m.empresa_id }, select: { activo: true, nombre: true } });
  if (empresa?.estado !== 'activa' || persona?.estado !== 'activa' || !rol?.activo) return null;
  await tx.$queryRaw`SELECT set_config('app.empresa_id', ${m.empresa_id}, true)`;
  const grants = await tx.rol_empresarial_permiso.findMany({ where: { empresa_id: m.empresa_id, rol_empresarial_id: m.rol_empresarial_id }, select: { permiso_id: true } });
  const permisos = await tx.permiso.findMany({ where: { id: { in: grants.map(g => g.permiso_id) }, ambito: 'empresarial' }, select: { codigo: true } });
  return {
    cuentaId, ambito, empresaId: m.empresa_id, razonSocial: empresa.razon_social, membresiaId: m.id,
    nombre: [persona.nombre, persona.apellidos].filter(Boolean).join(' '),
    correo: cuenta.correo, rol: rol.nombre, permisos: permisos.map(p => p.codigo),
  };
}
export type Identidad = NonNullable<Awaited<ReturnType<typeof identidad>>>;
