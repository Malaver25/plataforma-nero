import { Prisma } from '../../generated/prisma/client.js';
import { ErrorApi } from '../../http/errores.js';
import type { Transaccion } from '../autenticacion/repositorio.js';
import type { EdicionOrganizacion } from './validaciones.js';

export async function editar(tx: Transaccion, sesion: string, datos: EdicionOrganizacion, correlacion: string) {
  const [fila] = await tx.$queryRaw<{ resultado: string }[]>`
    SELECT public.editar_organizacion(${sesion},${datos.version}::integer,${datos.nombreComercial},
      ${datos.correoContacto},${datos.telefono},${correlacion}::uuid) AS resultado`;
  return fila.resultado;
}

export async function consultar(tx: Transaccion, empresaId: string) {
  const empresa = await tx.empresa.findUnique({
    where: { id: empresaId, estado: 'activa', archivado_en: null },
    select: {
      id: true, razon_social: true, nombre_comercial: true, ruc: true,
      correo_contacto: true, telefono: true, direccion: true,
      moneda: true, zona_horaria: true, version: true,
    },
  });
  if (!empresa) return null;
  return {
    id: empresa.id, razonSocial: empresa.razon_social, nombreComercial: empresa.nombre_comercial,
    ruc: empresa.ruc, correoContacto: empresa.correo_contacto, telefono: empresa.telefono,
    direccion: empresa.direccion, monedaBase: empresa.moneda, zonaHoraria: empresa.zona_horaria,
    version: empresa.version,
  };
}

// Conflicto notificado por el disparador al mover un proceso o archivar una referencia.
export function dependenciaDepartamento(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2010') {
    const driver = error.meta?.driverAdapterError;
    const causa = driver instanceof Error ? driver.cause : null;
    if (causa && typeof causa === 'object' && 'originalCode' in causa && causa.originalCode === 'PD001') {
      throw new ErrorApi(409, 'DEPARTAMENTOS_VINCULADOS', 'Hay departamentos vinculados.');
    }
  }
  throw error;
}
