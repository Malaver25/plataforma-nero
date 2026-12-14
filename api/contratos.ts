// DTO públicos de backend/openapi.json. Nunca incluyen secretos ni modelos Prisma.
export type UsuarioApi = { cuentaId: string; ambito: 'global' | 'empresarial'; empresaId: string | null; razonSocial?: string; membresiaId: string | null; permisos: string[] };
export type OperacionInvitacion = 'emitir' | 'reemplazar' | 'revocar';
export type AdministradorInicial = {
  nombre: string; correo: string; gestionable: boolean; expira: string | null;
  estado: 'sin_emitir' | 'vigente' | 'vencida' | 'revocada' | 'aceptada';
};
export type EmpresaApi = { id: string; razonSocial: string; nombreComercial: string | null; ruc: string; estado: 'pendiente' | 'activa' | 'inactiva'; monedaBase: string; zonaHoraria: string; fechaCreacion: string };
export type PaginaEmpresas = { empresas: EmpresaApi[]; total: number; pagina: number; limite: number };
export type AltaEmpresaApi = { razonSocial: string; nombreComercial: string | null; ruc: string; moneda: string; zonaHoraria: string; nombreAdministrador: string; correoAdministrador: string };
