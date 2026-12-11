import type { Transaccion } from '../autenticacion/repositorio.js';
export async function solicitar(tx: Transaccion, correo: string, hash: Uint8Array, correlacion: string) {
  const rows = await tx.$queryRaw<Array<{ recuperacion_id: string; expira: Date }>>`SELECT * FROM public.solicitar_recuperacion(${correo}::text,${Buffer.from(hash)}::bytea,${correlacion}::uuid)`;
  return rows[0];
}
export async function cuenta(tx: Transaccion, secreto: string) {
  const [row] = await tx.$queryRaw<Array<{ id: string | null }>>`SELECT public.cuenta_recuperacion(${secreto}::text) AS id`;
  return row?.id;
}
export async function confirmar(tx: Transaccion, secreto: string, hash: string, correlacion: string) {
  await tx.$executeRaw`SELECT public.confirmar_recuperacion(${secreto}::text,${hash}::text,${correlacion}::uuid)`;
}
