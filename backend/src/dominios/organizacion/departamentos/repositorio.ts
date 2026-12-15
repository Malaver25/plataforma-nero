import type { ConsultaListado } from '../validaciones.js';
import type { Prisma } from '../../../generated/prisma/client.js';
import type { Transaccion } from '../../autenticacion/repositorio.js';
import type { OperacionDepartamento } from './validaciones.js';

const nombre = { id: true, nombre: true } as const;
const persona = { ...nombre, apellidos: true } as const;
const campos = {
  ...nombre, version: true, estado: true, descripcion: true,
  sede: { select: { id: true, denominacion: true } },
  proceso: { select: nombre }, padre: { select: nombre }, responsable: { select: persona },
  _count: { select: { hijos: { where: { archivado_en: null } } } },
} as const;
function mostrar({ id, nombre, apellidos }: { id: string; nombre: string; apellidos: string | null }) {
  return { id, nombre: [nombre, apellidos].filter(Boolean).join(' ') };
}
function ficha({ responsable, _count, ...d }: Prisma.departamentoGetPayload<{ select: typeof campos }>) {
  return { ...d, responsable: responsable && mostrar(responsable), totalHijos: _count.hijos, conDependencias: _count.hijos > 0 };
}
export async function opciones(tx: Transaccion, empresa_id: string) {
  const where = { empresa_id, archivado_en: null };
  const sedes = await tx.sede.findMany({ where, select: campos.sede.select, orderBy: { denominacion: 'asc' } });
  const procesos = await tx.proceso.findMany({ where, select: { ...nombre, sede_id: true }, orderBy: { nombre: 'asc' } });
  const departamentos = await tx.departamento.findMany({
    where, select: { ...nombre, sede_id: true, padre_id: true }, orderBy: { nombre: 'asc' },
  });
  const personas = await tx.persona.findMany({
    where: { ...where, estado: 'activa', inversa_membresia_persona_empresa_id_persona_id: {
      empresa_id, estado: 'activa', membresia_cuenta_cuenta_id: { estado: 'activa' },
    } }, select: persona, orderBy: { nombre: 'asc' },
  });
  return { sedes, responsables: personas.map(mostrar),
    procesos: procesos.map(({ sede_id, ...p }) => ({ ...p, sedeId: sede_id })),
    departamentos: departamentos.map(({ sede_id, padre_id, ...d }) => ({ ...d, sedeId: sede_id, padreId: padre_id })) };
}
export async function detalle(tx: Transaccion, empresaId: string, id: string) {
  const departamento = await tx.departamento.findUnique({ where: { id, empresa_id: empresaId, archivado_en: null }, select: campos });
  return departamento && ficha(departamento);
}
export async function listar(tx: Transaccion, empresaId: string, { buscar, pagina, limite }: ConsultaListado) {
  const where: Prisma.departamentoWhereInput = { empresa_id: empresaId, archivado_en: null };
  if (buscar) {
    const filtro = { contains: buscar.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
    where.OR = [{ nombre: filtro }, { descripcion: filtro }, { estado: filtro },
      { sede: { denominacion: filtro } }, { proceso: { nombre: filtro } }, { padre: { nombre: filtro } },
      { responsable: { OR: [{ nombre: filtro }, { apellidos: filtro }] } }];
  }
  const total = await tx.departamento.count({ where });
  const actual = Math.min(pagina, Math.max(1, Math.ceil(total / limite)));
  const filas = await tx.departamento.findMany({ where, select: campos, orderBy: [{ nombre: 'asc' }, { id: 'asc' }],
    skip: (actual - 1) * limite, take: limite });
  return { departamentos: filas.map(ficha), total, pagina: actual, limite };
}
export async function escribir(tx: Transaccion, sesion: string, op: OperacionDepartamento, correlacion: string) {
  const id = op.accion === 'crear' ? null : op.id;
  const version = op.accion === 'crear' ? null : op.datos.version;
  const d = op.accion === 'eliminar' ? null : op.datos;
  const [fila] = await tx.$queryRaw<{ resultado: string; departamento_id: string | null }[]>`
    SELECT resultado,departamento_id FROM public.operar_departamento(${sesion},${op.accion},${id}::uuid,${version}::integer,
      ${d?.nombre ?? null},${d?.sedeId ?? null}::uuid,${d?.procesoId ?? null}::uuid,
      ${d?.responsableId ?? null}::uuid,${d?.padreId ?? null}::uuid,${d?.estado ?? null},${d?.descripcion ?? null},${correlacion}::uuid)`;
  return fila;
}
