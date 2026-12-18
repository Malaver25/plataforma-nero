import type { Prisma } from '../../../generated/prisma/client.js';
import type { Transaccion } from '../../autenticacion/repositorio.js';
import type { ConsultaNormas, OperacionNorma } from './validaciones.js';

const campos = { id:true, version:true, nombre:true, tipo:true, estado:true, descripcion:true, archivado_en:true } as const;
function ficha({ archivado_en, ...registro }: Prisma.norma_objetivoGetPayload<{select: typeof campos}>) {
  return { ...registro, archivado: archivado_en !== null };
}

export async function detalle(tx: Transaccion, empresa_id: string, id: string) {
  const fila = await tx.norma_objetivo.findUnique({ where: { empresa_id, id }, select: campos });
  return fila && ficha(fila);
}

function filtros(empresa_id: string, { buscar, estado, archivados, orden }: ConsultaNormas) {
  const where: Prisma.norma_objetivoWhereInput = {
    empresa_id, archivado_en: archivados ? { not: null } : null,
  };
  if (estado) where.estado = estado;
  if (buscar) {
    const filtro = { contains: buscar.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
    where.OR = [{ nombre: filtro }, { tipo: filtro }, { descripcion: filtro }];
  }
  const orderBy: Prisma.norma_objetivoOrderByWithRelationInput[] = [
    orden === 'recientes' ? { creado_en:'desc' } : { [orden]:'asc' }, { id:'asc' },
  ];
  return { where, orderBy };
}

export async function historial(tx: Transaccion, sesion: string, id: string) {
  return tx.$queryRaw<{accion:string; fecha:Date}[]>`SELECT accion,fecha FROM public.historial_norma(${sesion},${id}::uuid)`;
}

export async function exportar(tx: Transaccion, empresa: string, consulta: ConsultaNormas) {
  return tx.norma_objetivo.findMany({ ...filtros(empresa,consulta),
    select: { nombre:true, estado:true, tipo:true, descripcion:true } });
}

export async function listar(tx: Transaccion, empresa_id: string, consulta: ConsultaNormas) {
  const { pagina, limite } = consulta;
  const { where, orderBy } = filtros(empresa_id,consulta);
  const total = await tx.norma_objetivo.count({ where });
  const actual = Math.min(pagina, Math.max(1, Math.ceil(total / limite)));
  const filas = await tx.norma_objetivo.findMany({ where, select: campos, orderBy,
    skip: (actual - 1) * limite, take: limite });
  return { normas: filas.map(ficha), total, pagina: actual, limite };
}

export async function escribir(tx: Transaccion, sesion: string, op: OperacionNorma, correlacion: string) {
  const id = op.accion === 'crear' ? null : op.id;
  const version = op.accion === 'crear' ? null : op.datos.version;
  const d = op.accion === 'editar' || op.accion === 'crear' ? op.datos : null;
  const [fila] = await tx.$queryRaw<{ resultado: string; norma_id: string | null }[]>`
    SELECT resultado,norma_id FROM public.operar_norma(${sesion},${op.accion},${id}::uuid,${version}::integer,
      ${d?.nombre ?? null},${d?.tipo ?? null},${d?.estado ?? null},${d?.descripcion ?? null},${correlacion}::uuid)`;
  return fila;
}
