import type { Transaccion } from '../autenticacion/repositorio.js';
export async function consultar(tx: Transaccion, secreto: string) {
  const [fila] = await tx.$queryRaw<{ nombre: string | null }[]>`SELECT public.consultar_invitacion_inicial(${secreto}::text) AS nombre`;
  return fila?.nombre;
}
export interface Emision { invitacion_id: string | null; correo: string | null; expira: Date | null }
export async function gestionar(tx: Transaccion, sesion: string, empresa: string, operacion: string, hash: Uint8Array, correlacion: string) {
  const rows = await tx.$queryRaw<Emision[]>`SELECT * FROM public.gestionar_invitacion_inicial(${sesion}::text,${empresa}::uuid,${operacion}::text,${Buffer.from(hash)}::bytea,${correlacion}::uuid)`;
  return rows[0];
}
export async function aceptar(tx: Transaccion, secreto: string, argon: string, correlacion: string) {
  // executeRaw evita deserializar el tipo PostgreSQL void.
  await tx.$executeRaw`SELECT public.aceptar_invitacion_inicial(${secreto}::text,${argon}::text,${correlacion}::uuid)`;
}
