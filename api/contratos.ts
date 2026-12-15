// DTO públicos de backend/openapi.json. Nunca incluyen secretos ni modelos Prisma.
type IdentidadApi = { cuentaId: string; permisos: string[] };
export type UsuarioEmpresaApi = IdentidadApi & {
  ambito: 'empresarial'; empresaId: string; membresiaId: string; razonSocial: string;
  nombre: string; correo: string; rol: string;
};
export type UsuarioApi = UsuarioEmpresaApi | (IdentidadApi & {
  ambito: 'global'; empresaId: null; membresiaId: null;
});
export type OperacionInvitacion = 'emitir' | 'reemplazar' | 'revocar';
export type AdministradorInicial = {
  nombre: string; correo: string; gestionable: boolean; expira: string | null;
  estado: 'sin_emitir' | 'vigente' | 'vencida' | 'revocada' | 'aceptada';
};
export type EmpresaApi = { id: string; razonSocial: string; nombreComercial: string | null; ruc: string; estado: 'pendiente' | 'activa' | 'inactiva'; monedaBase: string; zonaHoraria: string; fechaCreacion: string };
export type PaginaEmpresas = { empresas: EmpresaApi[]; total: number; pagina: number; limite: number };
export type OrganizacionApi = Pick<EmpresaApi, 'id' | 'razonSocial' | 'nombreComercial' | 'ruc' | 'monedaBase' | 'zonaHoraria'> & {
  totalSedes?: number;
  totalProcesos?: number;
  correoContacto: string | null; telefono: string | null; direccion: string | null; version: number;
};
export type DatosSede = {
  denominacion: string; acronimo: string | null; direccion: string | null;
  localidad: string | null; provincia: string | null; pais: string | null;
};
export type SedeApi = DatosSede & { id: string; version: number; conDependencias: boolean; totalProcesos?: number };
export type DatosProceso = {
  nombre: string; sedeId: string; tipo: 'estrategico' | 'operativo' | 'apoyo'; descripcion: string | null;
};
export type ProcesoApi = Omit<DatosProceso, 'sedeId'> & {
  id: string; version: number; conDependencias: boolean; conAdjunto: boolean;
  sede: Pick<SedeApi, 'id' | 'denominacion'>;
};
export type PaginaProcesos = { procesos: ProcesoApi[]; total: number; pagina: number; limite: number };
export type PaginaSedes = { sedes: SedeApi[]; total: number; pagina: number; limite: number };
export type AltaEmpresaApi = { razonSocial: string; nombreComercial: string | null; ruc: string; moneda: string; zonaHoraria: string; nombreAdministrador: string; correoAdministrador: string };
