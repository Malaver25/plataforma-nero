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
  totalDepartamentos?: number;
  totalActivos?: number;
  correoContacto: string | null; telefono: string | null; direccion: string | null; version: number;
};
export type ConfiguracionEmpresaApi = OrganizacionApi & {
  tipoPersona: string | null; formaJuridica: string | null; actividad: string | null;
  region: string | null; ciudad: string | null; codigoPostal: string | null;
};
export type DatosSede = {
  denominacion: string; acronimo: string | null; direccion: string | null;
  localidad: string | null; provincia: string | null; pais: string | null;
};
export type VisibilidadInicio = { paneles: boolean; indicadores: boolean };
export type PreferenciasInterfaz = VisibilidadInicio & { version: number };
export type DatosNorma = {
  nombre: string;
  estado: 'Activa' | 'Inactiva';
  tipo: 'Norma' | 'Objetivo';
  descripcion: string | null;
};
export type NormaApi = DatosNorma & { id: string; version: number; archivado: boolean };
export type PaginaNormas = { normas: NormaApi[]; total: number; pagina: number; limite: number };

export type SedeApi = DatosSede & { id: string; version: number; conDependencias: boolean; conActivos: boolean; totalProcesos?: number };
export type DatosProceso = {
  nombre: string; sedeId: string; tipo: 'estrategico' | 'operativo' | 'apoyo'; descripcion: string | null;
};
export type ProcesoApi = Omit<DatosProceso, 'sedeId'> & {
  id: string; version: number; conDependencias: boolean; conAdjunto: boolean;
  sede: Pick<SedeApi, 'id' | 'denominacion'>;
};
type Referencia = { id: string; nombre: string };
export type DatosActivo = {
  nombre: string; estado: 'Activo' | 'Inactivo'; codigo: string | null; sedeId: string | null;
  responsableId: string | null; puestoPropietarioId: string | null; tipo: string | null;
  clasificacion: string | null; descripcion: string | null; configuracionActivo: string | null;
};
export type ActivoApi = Omit<DatosActivo, 'sedeId' | 'responsableId' | 'puestoPropietarioId'> & {
  id: string; version: number; sede: ProcesoApi['sede'] | null; responsable: Referencia | null; puestoPropietario: Referencia | null;
};
export type OpcionesActivo = { sedes: ProcesoApi['sede'][]; responsables: Referencia[]; puestos: Referencia[] };
export type PaginaActivos = { activos: ActivoApi[]; total: number; pagina: number; limite: number };
export type DatosDepartamento = {
  nombre: string; sedeId: string; procesoId: string | null; padreId: string | null; responsableId: string | null;
  descripcion: string | null; estado: 'Activo' | 'Inactivo';
};
export type DepartamentoApi = Pick<DatosDepartamento, 'nombre' | 'estado' | 'descripcion'> & {
  id: string; version: number; sede: ProcesoApi['sede']; responsable: Referencia | null; padre: Referencia | null;
  proceso: Referencia | null; totalHijos: number; conDependencias: boolean;
};
export type OpcionesDepartamento = {
  sedes: ProcesoApi['sede'][]; responsables: Referencia[];
  procesos: (Referencia & { sedeId: string })[];
  departamentos: (Referencia & { sedeId: string; padreId: string | null })[];
};
export type PaginaDepartamentos = { departamentos: DepartamentoApi[]; total: number; pagina: number; limite: number };
export type PaginaProcesos = { procesos: ProcesoApi[]; total: number; pagina: number; limite: number };
export type PaginaSedes = { sedes: SedeApi[]; total: number; pagina: number; limite: number };
export type AltaEmpresaApi = { razonSocial: string; nombreComercial: string | null; ruc: string; moneda: string; zonaHoraria: string; nombreAdministrador: string; correoAdministrador: string };
