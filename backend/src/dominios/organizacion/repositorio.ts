import { Prisma } from '../../generated/prisma/client.js';
import { ErrorApi } from '../../http/errores.js';
import type { Transaccion } from '../autenticacion/repositorio.js';
import type { ConfiguracionEmpresa, EdicionOrganizacion } from './validaciones.js';

export async function editar(tx: Transaccion, sesion: string, datos: EdicionOrganizacion, correlacion: string) {
  const [fila] = await tx.$queryRaw<{ resultado: string }[]>`
    SELECT public.editar_organizacion(${sesion},${datos.version}::integer,${datos.nombreComercial},
      ${datos.correoContacto},${datos.telefono},${correlacion}::uuid) AS resultado`;
  return fila.resultado;
}

export async function administradorInicial(tx: Transaccion, empresaId: string, membresiaId: string) {
  return tx.membresia.findUnique({
    where: {
      id: membresiaId, empresa_id: empresaId, administrador_inicial: true, estado: 'activa',
      membresia_rol_empresarial_empresa_id_rol_empresarial_id: { codigo: 'administrador_empresarial_inicial', activo: true },
    },
    select: { id: true },
  });
}

export async function configurar(tx: Transaccion, sesion: string, datos: ConfiguracionEmpresa, correlacion: string) {
  const [fila] = await tx.$queryRaw<{ resultado: string }[]>`
    SELECT public.configurar_organizacion(${sesion},${datos.version}::integer,${datos.nombreComercial},
      ${datos.correoContacto},${datos.telefono},${datos.actividad},${correlacion}::uuid) AS resultado`;
  return fila.resultado;
}

export async function consultar(tx: Transaccion, empresaId: string, configuracion = false) {
  const empresa = await tx.empresa.findUnique({
    where: { id: empresaId, estado: 'activa', archivado_en: null },
    select: {
      id: true, razon_social: true, nombre_comercial: true, ruc: true,
      correo_contacto: true, telefono: true, direccion: true,
      moneda: true, zona_horaria: true, version: true,
      tipo_persona: configuracion, forma_juridica: configuracion, actividad: configuracion,
      region: configuracion, ciudad: configuracion, codigo_postal: configuracion,
    },
  });
  if (!empresa) return null;
  return {
    id: empresa.id, razonSocial: empresa.razon_social, nombreComercial: empresa.nombre_comercial,
    ruc: empresa.ruc, correoContacto: empresa.correo_contacto, telefono: empresa.telefono,
    direccion: empresa.direccion, monedaBase: empresa.moneda, zonaHoraria: empresa.zona_horaria,
    version: empresa.version,
    ...(configuracion && {
      tipoPersona: empresa.tipo_persona, formaJuridica: empresa.forma_juridica, actividad: empresa.actividad,
      region: empresa.region, ciudad: empresa.ciudad, codigoPostal: empresa.codigo_postal,
    }),
  };
}

// Conflicto notificado por el disparador al mover un proceso o archivar una referencia.
export function dependenciaEstructura(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2010') {
    const driver = error.meta?.driverAdapterError;
    const causa = driver instanceof Error ? driver.cause : null;
    if (causa && typeof causa === 'object' && 'originalCode' in causa) {
      if (causa.originalCode === 'PA001') throw new ErrorApi(409, 'ACTIVOS_VINCULADOS', 'Hay activos vinculados.');
      if (causa.originalCode === 'PD001') throw new ErrorApi(409, 'DEPARTAMENTOS_VINCULADOS', 'Hay departamentos vinculados.');
    }
  }
  throw error;
}
