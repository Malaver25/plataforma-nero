import type { ConsultaListado } from '../validaciones.js';
import type { Prisma } from '../../../generated/prisma/client.js';
import type { Transaccion } from '../../autenticacion/repositorio.js';
import type { OperacionProceso } from './validaciones.js';

const campos = {
  id: true, version: true, nombre: true, tipo: true, descripcion: true, adjunto_archivo_id: true,
  proceso_sede_empresa_id_sede_id: { select: { id: true, denominacion: true } },
  departamentos: { where: { archivado_en: null }, select: { id: true }, take: 1 },
  // Solo interesa la existencia. El alias de _count para puesto_proceso supera el límite de PostgreSQL.
  inversa_proceso_proceso_empresa_id_padre_id: { where: { archivado_en: null }, select: { id: true }, take: 1 },
  inversa_puesto_proceso_proceso_empresa_id_proceso_id: { select: { proceso_id: true }, take: 1 },
} as const;
function ficha(p: Prisma.procesoGetPayload<{ select: typeof campos }>) {
  return { id: p.id, version: p.version, nombre: p.nombre, tipo: p.tipo, descripcion: p.descripcion,
    sede: p.proceso_sede_empresa_id_sede_id, conAdjunto: !!p.adjunto_archivo_id,
    conDependencias: p.departamentos.length > 0 || p.inversa_proceso_proceso_empresa_id_padre_id.length > 0 ||
      p.inversa_puesto_proceso_proceso_empresa_id_proceso_id.length > 0 };
}
export async function detalle(tx: Transaccion, empresaId: string, id: string) {
  const proceso = await tx.proceso.findUnique({ where: { id, empresa_id: empresaId, archivado_en: null }, select: campos });
  return proceso && ficha(proceso);
}
export async function listar(tx: Transaccion, empresaId: string, { buscar, pagina, limite }: ConsultaListado) {
  const where: Prisma.procesoWhereInput = { empresa_id: empresaId, archivado_en: null };
  if (buscar) {
    const filtro = { contains: buscar.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
    where.OR = [{ nombre: filtro }, { descripcion: filtro }, { tipo: { ...filtro, contains: filtro.contains.replace(/é/gi, 'e') } },
      { proceso_sede_empresa_id_sede_id: { empresa_id: empresaId, denominacion: filtro } }];
  }
  const total = await tx.proceso.count({ where });
  const actual = Math.min(pagina, Math.max(1, Math.ceil(total / limite)));
  const filas = await tx.proceso.findMany({ where, select: campos, orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
    skip: (actual - 1) * limite, take: limite });
  return { procesos: filas.map(ficha), total, pagina: actual, limite };
}
export async function escribir(tx: Transaccion, sesion: string, op: OperacionProceso, correlacion: string) {
  const id = op.accion === 'crear' ? null : op.id;
  const version = op.accion === 'crear' ? null : op.datos.version;
  const d = op.accion === 'eliminar' ? null : op.datos;
  const [fila] = await tx.$queryRaw<{ resultado: string; proceso_id: string | null }[]>`
    SELECT resultado,proceso_id FROM public.operar_proceso(${sesion},${op.accion},${id}::uuid,${version}::integer,
      ${d?.nombre ?? null},${d?.sedeId ?? null}::uuid,${d?.tipo ?? null},${d?.descripcion ?? null},${correlacion}::uuid)`;
  return fila;
}
