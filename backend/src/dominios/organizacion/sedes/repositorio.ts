import type { ConsultaListado } from '../validaciones.js';
import type { Prisma } from '../../../generated/prisma/client.js';
import type { Transaccion } from '../../autenticacion/repositorio.js';
import type { OperacionSede } from './validaciones.js';

const campos = {
  id: true, version: true, denominacion: true, acronimo: true, direccion: true,
  localidad: true, provincia: true, pais: true,
  _count: { select: { activos: { where: { archivado_en: null } }, departamentos: { where: { archivado_en: null } }, inversa_proceso_sede_empresa_id_sede_id: true, inversa_puesto_sede_empresa_id_sede_id: true } },
} as const;
function ficha({ _count, ...sede }: Prisma.sedeGetPayload<{ select: typeof campos }>, totalProcesos?: number) {
  return { ...sede, conActivos: _count.activos > 0, conDependencias: Object.values(_count).some(n => n > 0), totalProcesos };
}

export async function detalle(tx: Transaccion, empresaId: string, id: string, verProcesos: boolean) {
  const sede = await tx.sede.findUnique({ where: { id, empresa_id: empresaId, archivado_en: null }, select: campos });
  if (!sede) return null;
  return ficha(sede, verProcesos ? await tx.proceso.count({ where: { empresa_id: empresaId, sede_id: id, archivado_en: null } }) : undefined);
}

export async function listar(tx: Transaccion, empresaId: string, { buscar, pagina, limite }: ConsultaListado, verProcesos: boolean) {
  const where: Prisma.sedeWhereInput = { empresa_id: empresaId, archivado_en: null };
  if (buscar) {
    const filtro = { contains: buscar.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
    where.OR = [{ denominacion: filtro }, { acronimo: filtro }, { direccion: filtro },
      { localidad: filtro }, { provincia: filtro }, { pais: filtro }];
  }
  const total = await tx.sede.count({ where });
  const actual = Math.min(pagina, Math.max(1, Math.ceil(total / limite)));
  const filas = await tx.sede.findMany({ where, select: campos, orderBy: [{ denominacion: 'asc' }, { id: 'asc' }],
    skip: (actual - 1) * limite, take: limite });
  const grupos = verProcesos && filas.length ? await tx.proceso.groupBy({
    by: ['sede_id'], where: { empresa_id: empresaId, archivado_en: null, sede_id: { in: filas.map(s => s.id) } }, _count: true,
  }) : [];
  const recuentos = new Map(grupos.map(g => [g.sede_id, g._count]));
  return { sedes: filas.map(s => ficha(s, verProcesos ? recuentos.get(s.id) ?? 0 : undefined)), total, pagina: actual, limite };
}

export async function escribir(tx: Transaccion, sesion: string, op: OperacionSede, correlacion: string) {
  const id = op.accion === 'crear' ? null : op.id;
  const version = op.accion === 'crear' ? null : op.datos.version;
  const d = op.accion === 'eliminar' ? null : op.datos;
  const [fila] = await tx.$queryRaw<{resultado: string; sede_id: string | null}[]>`
    SELECT resultado,sede_id FROM public.operar_sede(${sesion},${op.accion},${id}::uuid,${version}::integer,
      ${d?.denominacion ?? null},${d?.acronimo ?? null},${d?.direccion ?? null},${d?.localidad ?? null},
      ${d?.provincia ?? null},${d?.pais ?? null},${correlacion}::uuid)`;
  return fila;
}
