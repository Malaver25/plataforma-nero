import type { ConsultaListado } from '../validaciones.js';
import type { Prisma } from '../../../generated/prisma/client.js';
import type { Transaccion } from '../../autenticacion/repositorio.js';
import type { OperacionActivo } from './validaciones.js';

import { nombre, persona, mostrar, opcionesSedeResponsable } from '../opciones.js';

const campos = {
  ...nombre, version: true, codigo: true, tipo: true, clasificacion: true, estado: true,
  descripcion: true, configuracion_activo: true,
  sede: { select: { id: true, denominacion: true } },
  puestoPropietario: { select: nombre }, responsable: { select: persona },
} as const;
function ficha({ responsable, configuracion_activo, ...activo }: Prisma.activoGetPayload<{ select: typeof campos }>) {
  return { ...activo, configuracionActivo: configuracion_activo, responsable: responsable && mostrar(responsable) };
}
export async function opciones(tx: Transaccion, empresa_id: string) {
  const opciones = await opcionesSedeResponsable(tx, empresa_id);
  const puestos = await tx.puesto.findMany({ where: { empresa_id, archivado_en: null }, select: nombre, orderBy: { nombre: 'asc' } });
  return { ...opciones, puestos };
}
export async function detalle(tx: Transaccion, empresaId: string, id: string) {
  const activo = await tx.activo.findUnique({ where: { id, empresa_id: empresaId, archivado_en: null }, select: campos });
  return activo && ficha(activo);
}
export async function listar(tx: Transaccion, empresaId: string, { buscar, pagina, limite }: ConsultaListado) {
  const where: Prisma.activoWhereInput = { empresa_id: empresaId, archivado_en: null };
  if (buscar) {
    const filtro = { contains: buscar.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
    where.OR = [{ nombre: filtro }, { descripcion: filtro }, { estado: filtro },
      { sede: { denominacion: filtro } }, { puestoPropietario: { nombre: filtro } },
      { codigo: filtro }, { tipo: filtro }, { clasificacion: filtro }, { configuracion_activo: filtro },
      { responsable: { OR: [{ nombre: filtro }, { apellidos: filtro }] } }];
  }
  const total = await tx.activo.count({ where });
  const actual = Math.min(pagina, Math.max(1, Math.ceil(total / limite)));
  const filas = await tx.activo.findMany({ where, select: campos, orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
    skip: (actual - 1) * limite, take: limite });
  return { activos: filas.map(ficha), total, pagina: actual, limite };
}
export async function escribir(tx: Transaccion, sesion: string, op: OperacionActivo, correlacion: string) {
  const id = op.accion === 'crear' ? null : op.id;
  const version = op.accion === 'crear' ? null : op.datos.version;
  const d = op.accion === 'eliminar' ? null : op.datos;
  const [fila] = await tx.$queryRaw<{ resultado: string; activo_id: string | null }[]>`
    SELECT resultado,activo_id FROM public.operar_activo(${sesion},${op.accion},${id}::uuid,${version}::integer,
      ${d?.nombre ?? null},${d?.sedeId ?? null}::uuid,${d?.puestoPropietarioId ?? null}::uuid,
      ${d?.responsableId ?? null}::uuid,${d?.codigo ?? null},${d?.tipo ?? null},${d?.clasificacion ?? null},
      ${d?.configuracionActivo ?? null},${d?.estado ?? null},${d?.descripcion ?? null},${correlacion}::uuid)`;
  return fila;
}
