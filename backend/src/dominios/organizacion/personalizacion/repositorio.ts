import type { Transaccion } from '../../autenticacion/repositorio.js';
import type { EdicionInterfaz } from './validaciones.js';

export async function leer(tx: Transaccion, empresa_id: string) {
  const fila = await tx.preferencia_interfaz_empresa.findUnique({
    where: { empresa_id }, select: { mostrar_paneles: true, mostrar_indicadores: true, version: true },
  });
  return { paneles: fila?.mostrar_paneles ?? true, indicadores: fila?.mostrar_indicadores ?? true, version: fila?.version ?? 0 };
}

export async function guardar(tx: Transaccion, sesion: string, correlacion: string, d: EdicionInterfaz) {
  const [fila] = await tx.$queryRaw<{ resultado: string }[]>`
    SELECT public.guardar_personalizacion(${sesion},${d.version}::integer,${d.paneles},${d.indicadores},${correlacion}::uuid) AS resultado`;
  return fila.resultado;
}
