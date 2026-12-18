import type { Transaccion } from '../autenticacion/repositorio.js';

export const nombre = { id: true, nombre: true } as const;
export const persona = { ...nombre, apellidos: true } as const;
export function mostrar({ id, nombre, apellidos }: { id: string; nombre: string; apellidos: string | null }) {
  return { id, nombre: [nombre, apellidos].filter(Boolean).join(' ') };
}

export async function opcionesSedeResponsable(tx: Transaccion, empresa_id: string) {
  const where = { empresa_id, archivado_en: null };
  const sedes = await tx.sede.findMany({ where, select: { id: true, denominacion: true }, orderBy: { denominacion: 'asc' } });
  const personas = await tx.persona.findMany({
    where: { ...where, estado: 'activa', inversa_membresia_persona_empresa_id_persona_id: {
      empresa_id, estado: 'activa', membresia_cuenta_cuenta_id: { estado: 'activa' },
    } }, select: persona, orderBy: { nombre: 'asc' },
  });
  return { sedes, responsables: personas.map(mostrar) };
}
