import type { Transaccion } from '../autenticacion/repositorio.js';
import { resultadoEmpresas, type ConsultaEmpresas } from './validaciones.js';
import { empresaAdministrativa, type AltaEmpresa } from './validaciones.js';
import { z } from 'zod';
const resultadoAlta = z.union([z.object({ empresa: empresaAdministrativa }), z.object({ error: z.literal('IDENTIFICADORES_EXISTENTES') })]);
export async function crear(tx: Transaccion, secreto: string, datos: AltaEmpresa, correlacion: string) {
  const rows = await tx.$queryRaw<Array<{ resultado: unknown }>>`SELECT public.crear_empresa_pendiente(
    ${secreto}::text,${datos.razonSocial}::text,${datos.nombreComercial}::text,${datos.ruc}::text,
    ${datos.moneda}::text,${datos.zonaHoraria}::text,${datos.nombreAdministrador}::text,${datos.correoAdministrador}::text,${correlacion}::uuid) AS resultado`;
  return resultadoAlta.parse(rows[0]?.resultado);
}
const ficha = resultadoEmpresas.extend({
  administradorInicial: z.object({
    nombre: z.string(), correo: z.string(), gestionable: z.boolean(), expira: z.string().nullable(),
    estado: z.enum(['sin_emitir','vigente','vencida','revocada','aceptada']),
  }).nullable(),
});
export async function consultar(tx: Transaccion, secreto: string, filtro: ConsultaEmpresas, id: string | null) {
  if (id) {
    const [row] = await tx.$queryRaw<Array<{ resultado: unknown }>>`SELECT public.ficha_empresa_administrativa(${secreto}::text,${id}::uuid) AS resultado`;
    return ficha.parse(row?.resultado);
  }
  const rows = await tx.$queryRaw<Array<{ resultado: unknown }>>`SELECT public.consultar_empresas_administrativas(
    ${secreto}::text,${id}::uuid,${filtro.buscar}::text,${filtro.estado ?? null}::text,${filtro.pagina}::integer,${filtro.limite}::integer) AS resultado`;
  return resultadoEmpresas.parse(rows[0]?.resultado);
}
