import type { AdministradorInicial, ConfiguracionEmpresaApi, AltaEmpresaApi, EmpresaApi, OperacionInvitacion, OrganizacionApi, PaginaEmpresas, UsuarioApi } from './contratos';
import type { PreferenciasInterfaz, VisibilidadInicio, DatosNorma, NormaApi, PaginaNormas, ActivoApi, DatosActivo, OpcionesActivo, PaginaActivos, DatosDepartamento, DepartamentoApi, PaginaDepartamentos, OpcionesDepartamento, DatosProceso, DatosSede, PaginaProcesos, PaginaSedes, ProcesoApi, SedeApi } from './contratos';
export const modo = process.env.NEXT_PUBLIC_AYTANA_MODE ?? 'demo';
export function configuracionApi() {
  if (modo !== 'api') throw new Error('Modo API no configurado.');
  const url = new URL(process.env.NEXT_PUBLIC_AYTANA_API_URL ?? '');
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname.replace(/\/$/, '') !== '/api/v1') throw new Error('Configuración API inválida.');
  if (typeof window !== 'undefined' && (url.hostname !== window.location.hostname || url.protocol !== window.location.protocol)) throw new Error('Frontend y API deben usar el mismo nombre de host y protocolo.');
  return url.toString().replace(/\/$/, '');
}
export class ErrorHttp extends Error { constructor(public status: number, mensaje: string, public reintentarEn = 0) { super(mensaje); } }
export class NormaDuplicada extends ErrorHttp {
  constructor() { super(409, 'Ya existe un registro sin archivar con este nombre y tipo. Cambia el nombre o el tipo antes de continuar.'); }
}
export class SedeDuplicada extends ErrorHttp {
  constructor() { super(409, 'Ya existe una sede con esa denominación en tu empresa.'); }
}
export class ErrorActivo extends ErrorHttp {
  constructor(public campo: keyof DatosActivo, status: number, mensaje: string) { super(status, mensaje); }
}
const camposActivo: Record<string, [keyof DatosActivo, string]> = {
  ACTIVO_DUPLICADO: ['codigo', 'Ya existe un activo con ese acrónimo o ID en la empresa.'],
  PUESTO_INVALIDO: ['puestoPropietarioId', 'Selecciona un puesto disponible de tu empresa.'],
  SEDE_INVALIDA: ['sedeId', 'Selecciona una sede disponible.'],
  RESPONSABLE_INVALIDO: ['responsableId', 'Selecciona un responsable activo.'],
};
export class ErrorDepartamento extends ErrorHttp {
  constructor(public campo: keyof DatosDepartamento, status: number, mensaje: string) { super(status, mensaje); }
}
const camposDepartamento: Record<string, [keyof DatosDepartamento, string]> = {
  DEPARTAMENTO_DUPLICADO: ['nombre', 'Ya existe un departamento con ese nombre en esta sede.'],
  DEPARTAMENTO_VINCULADO: ['sedeId', 'Reasigna los subdepartamentos antes de cambiar de sede o archivar.'],
  SEDE_INVALIDA: ['sedeId', 'Selecciona una sede disponible.'],
  PROCESO_INVALIDO: ['procesoId', 'Selecciona un proceso de esta sede.'],
  RESPONSABLE_INVALIDO: ['responsableId', 'Selecciona un responsable activo.'],
  SUPERIOR_INVALIDO: ['padreId', 'Selecciona un departamento superior de esta sede.'],
  CICLO: ['padreId', 'La selección crearía una jerarquía circular.'],
};
export class ErrorCampoProceso extends ErrorHttp {
  constructor(public campo: 'nombre' | 'sedeId', status: number, mensaje: string) { super(status, mensaje); }
}
export class ErrorAlta extends ErrorHttp {
  constructor(public campos: string[]) { super(400, 'Revisa los datos de la empresa.'); }
}
export const bloqueoSedeActivos = 'No se puede archivar esta sede porque tiene activos sin archivar, aunque estén inactivos. Reasígnalos, desvincúlalos o archívalos primero.';

export function mensajeApi(error: unknown): string {
  return error instanceof ErrorHttp ? error.message : 'No se pudo contactar con la API. Comprueba la configuración y el servidor; no se utilizarán datos demo.';
}
const esperas = new Map<string, number>();
function grupo(ruta: string, metodo?: string) {
  if (ruta.startsWith('/organizacion/')) return ruta.split('?')[0].replace(/\/(sedes|procesos|departamentos|activos|normas)\/[^/]+/, '/$1/:id') + (metodo ?? 'GET');
  if (ruta === '/invitaciones/consultar') return ruta;
  if (ruta.startsWith('/invitaciones/')) return 'invitaciones';
  return ruta.startsWith('/administracion/empresas') ? 'empresas:' + (metodo ?? 'GET') : ruta;
}
function limite(hasta: number) {
  return new ErrorHttp(429, `Demasiadas solicitudes. Vuelve a intentarlo en ${Math.max(1, Math.ceil((hasta - Date.now()) / 1000))} s.`, hasta);
}
async function ejecutar<T>(ruta: string, opciones: RequestInit): Promise<T> {
  const clave = grupo(ruta, opciones.method);
  const hasta = esperas.get(clave) ?? 0;
  if (hasta > Date.now()) throw limite(hasta);
  const respuesta = await fetch(`${configuracionApi()}${ruta}`, {
    ...opciones, credentials: 'include', cache: 'no-store',
    headers: { ...(opciones.method === 'POST' ? { 'Content-Type': 'application/json', 'X-AYTANA-CSRF': '1' } : {}), ...opciones.headers },
  });
  if (!respuesta.ok) {
    if (respuesta.status === 400 && ruta === '/administracion/empresas' && opciones.method === 'POST') {
      const cuerpo = await respuesta.json().catch(() => null);
      if (Array.isArray(cuerpo?.error?.campos)) throw new ErrorAlta(cuerpo.error.campos);
    }
    if (respuesta.status === 429) {
      const valor = respuesta.headers.get('Retry-After')?.trim() ?? '';
      const fecha = /^\d+$/.test(valor) ? Date.now() + Number(valor) * 1000 : Date.parse(valor);
      const hasta = Math.max(esperas.get(clave) ?? 0, Number.isFinite(fecha) ? fecha : Date.now() + 60000);
      esperas.set(clave, hasta);
      throw limite(hasta);
    }
    if (respuesta.status === 401 && ruta !== '/auth/login') window.dispatchEvent(new Event('aytana:sesion-expirada'));
    if (ruta === '/organizacion/personalizacion/editar' && respuesta.status === 409)
      throw new ErrorHttp(409, 'Las preferencias cambiaron en otra sesión. Recarga los valores antes de guardar.');
    if (ruta.startsWith('/organizacion/normas')) {
      if (respuesta.status === 404) throw new ErrorHttp(404, 'Registro no disponible. Actualiza el listado.');
      if (respuesta.status === 409) {
        if ((await respuesta.json().catch(() => null))?.error?.codigo === 'NORMA_DUPLICADA') throw new NormaDuplicada();
        throw new ErrorHttp(409, 'El registro cambió. Actualiza el listado antes de continuar.');
      }
      if (respuesta.status === 400) throw new ErrorHttp(400, 'Revisa los campos de la norma u objetivo.');
    }
    if (ruta.startsWith('/organizacion/activos')) {
      if (respuesta.status === 404) throw new ErrorHttp(404, 'Activo no disponible. Actualiza el listado.');
      if (respuesta.status === 409 || respuesta.status === 400) {
        const codigo = (await respuesta.json().catch(() => null))?.error?.codigo;
        const campo = camposActivo[codigo];
        if (campo) throw new ErrorActivo(campo[0], respuesta.status, campo[1]);
        if (respuesta.status === 409) throw new ErrorHttp(409, 'El activo cambió. Actualiza el listado.');
      }
    }
    if (ruta.startsWith('/organizacion/departamentos')) {
      if (respuesta.status === 404) throw new ErrorHttp(404, 'Departamento no disponible. Actualiza el listado.');
      if (respuesta.status === 409 || respuesta.status === 400) {
        const codigo = (await respuesta.json().catch(() => null))?.error?.codigo;
        const campo = camposDepartamento[codigo];
        if (campo) throw new ErrorDepartamento(campo[0], respuesta.status, campo[1]);
        if (respuesta.status === 409) throw new ErrorHttp(409, 'El departamento cambió. Actualiza el listado.');
      }
    }
    if (ruta.startsWith('/organizacion/procesos')) {
      if (respuesta.status === 404) throw new ErrorHttp(404, 'Proceso no disponible. Actualiza el listado.');
      if (respuesta.status === 409 || respuesta.status === 400) {
        const codigo = (await respuesta.json().catch(() => null))?.error?.codigo;
        if (codigo === 'PROCESO_DUPLICADO') throw new ErrorCampoProceso('nombre', 409, 'Ya existe un proceso con ese nombre en la empresa.');
        if (codigo === 'SEDE_INVALIDA') throw new ErrorCampoProceso('sedeId', 400, 'Selecciona una sede activa de tu empresa.');
        if (codigo === 'PROCESO_VINCULADO' || codigo === 'DEPARTAMENTOS_VINCULADOS') throw new ErrorCampoProceso('sedeId', 409, 'Los vínculos con otros procesos, departamentos o puestos impiden esta operación.');
        if (respuesta.status === 409) throw new ErrorHttp(409, 'El proceso cambió. Actualiza el listado antes de continuar.');
      }
    }
    if (ruta.startsWith('/organizacion/sedes')) {
      if (respuesta.status === 404) throw new ErrorHttp(404, 'Sede no disponible. Actualiza el listado.');
      if (respuesta.status === 409) {
        const codigo = (await respuesta.json().catch(() => null))?.error?.codigo;
        if (codigo === 'SEDE_DUPLICADA') throw new SedeDuplicada();
        if (codigo === 'ACTIVOS_VINCULADOS') throw new ErrorHttp(409, bloqueoSedeActivos);
        throw new ErrorHttp(409, codigo === 'SEDE_VINCULADA' || codigo === 'DEPARTAMENTOS_VINCULADOS'
          ? 'No se puede eliminar una sede con activos, procesos, departamentos o puestos vinculados.'
          : 'La sede cambió en otra sesión. Actualiza el listado antes de continuar.');
      }
    }
    if (ruta.startsWith('/invitaciones/')) {
      if (respuesta.status === 503) {
        const cuerpo = await respuesta.json().catch(() => null);
        throw new ErrorHttp(503, cuerpo?.error?.codigo === 'ENTREGA_FALLIDA'
          ? 'No se pudo confirmar la entrega. Reemplaza la invitación antes de volver a enviarla.'
          : 'El servicio de invitaciones no está disponible en este entorno.');
      }
      if (respuesta.status === 409) throw new ErrorHttp(409, 'La operación no es válida para el estado actual de la invitación. Si ya existe una, puedes reemplazarla.');
      if (respuesta.status === 400 && ruta !== '/invitaciones/inicial') throw new ErrorHttp(400, 'Enlace inválido, vencido, revocado o ya utilizado. Solicita una nueva invitación.');
    }
    if ((ruta === '/organizacion/editar' || ruta === '/organizacion/configuracion/editar') && respuesta.status === 409) throw new ErrorHttp(409, 'Otra edición modificó la organización. Recarga la ficha antes de volver a editar.');
    const mensajes: Record<number, string> = {
      400: 'Revisa los datos introducidos.', 401: ruta === '/auth/login' ? 'Credenciales o tipo de acceso no válidos.' : 'La sesión ha expirado o fue revocada. Inicia sesión nuevamente.',
      403: 'No tienes permiso para realizar esta operación.', 404: 'Empresa no disponible.',
      409: 'El RUC o correo ya está registrado. No se ha creado otra empresa; reutilizar una cuenta existente todavía no está habilitado.',
      429: 'Demasiadas solicitudes. Espera antes de volver a intentarlo.',
    };
    throw new ErrorHttp(respuesta.status, mensajes[respuesta.status] ?? 'El servidor no pudo completar la solicitud.');
  }
  if (ruta.startsWith('/organizacion/normas/exportar?')) return await respuesta.blob() as T;
  if (respuesta.status === 204) return undefined as T;
  return (await respuesta.json()).data as T;
}
type Lectura = { control: AbortController; promesa: Promise<unknown>; lectores: number };
const pendientes = new Map<string, Lectura>();
function solicitar<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  if (opciones.method === 'POST') return ejecutar<T>(ruta, opciones);
  const signal = opciones.signal;
  if (signal?.aborted) return Promise.reject(signal.reason);
  let lectura = pendientes.get(ruta);
  if (!lectura) {
    const control = new AbortController();
    const promesa = ejecutar<T>(ruta, { ...opciones, signal: control.signal }).finally(() => {
      if (pendientes.get(ruta)?.control === control) pendientes.delete(ruta);
    });
    lectura = { control, promesa, lectores: 0 };
    pendientes.set(ruta, lectura);
  }
  const compartida = lectura;
  compartida.lectores++;
  return new Promise<T>((resolve, reject) => {
    const cancelar = () => {
      if (--compartida.lectores === 0 && pendientes.get(ruta) === compartida) {
        pendientes.delete(ruta);
        compartida.control.abort();
      }
      reject(signal?.reason);
    };
    signal?.addEventListener('abort', cancelar, { once: true });
    compartida.promesa.then(valor => resolve(valor as T), reject)
      .finally(() => signal?.removeEventListener('abort', cancelar));
  });
}
export const api = {
  configuracionEmpresa: (signal: AbortSignal) =>
    solicitar<{ organizacion: ConfiguracionEmpresaApi }>('/organizacion/configuracion', { signal }),
  configurarEmpresa: (datos: Pick<ConfiguracionEmpresaApi, 'version' | 'nombreComercial' | 'correoContacto' | 'telefono' | 'actividad'> & { membresiaId: string }) =>
    solicitar<{ organizacion: ConfiguracionEmpresaApi }>('/organizacion/configuracion/editar',
      { method: 'POST', body: JSON.stringify(datos) }),
  visibilidadInicio: (signal: AbortSignal) => solicitar<VisibilidadInicio>('/organizacion/personalizacion/inicio', { signal }),
  personalizacion: (signal: AbortSignal) => solicitar<PreferenciasInterfaz>('/organizacion/personalizacion', { signal }),
  guardarPersonalizacion: (membresiaId: string, datos: PreferenciasInterfaz) =>
    solicitar<PreferenciasInterfaz>('/organizacion/personalizacion/editar',
      { method: 'POST', body: JSON.stringify({ membresiaId, ...datos }) }),
  exportarNormas: (query: string) => solicitar<Blob>('/organizacion/normas/exportar?' + query),
  cambiarArchivoNorma: (membresiaId: string, norma: NormaApi) => solicitar<{ norma: NormaApi }>(
    '/organizacion/normas/' + encodeURIComponent(norma.id) + (norma.archivado ? '/restaurar' : '/archivar'),
    { method: 'POST', body: JSON.stringify({ membresiaId, version: norma.version }) }),
  normas: (query: string, signal: AbortSignal) => solicitar<PaginaNormas>('/organizacion/normas?' + query, { signal }),
  norma: (id: string, signal: AbortSignal) => solicitar<{ norma: NormaApi; historial: { fecha: string; accion: string }[] }>('/organizacion/normas/' + encodeURIComponent(id), { signal }),
  guardarNorma: (membresiaId: string, datos: DatosNorma, anterior?: NormaApi) =>
    solicitar<{ norma: NormaApi }>('/organizacion/normas' + (anterior ? '/' + encodeURIComponent(anterior.id) + '/editar' : ''),
      { method: 'POST', body: JSON.stringify({ ...datos, membresiaId, version: anterior?.version }) }),
  sesion: (signal?: AbortSignal) => solicitar<{ usuario: UsuarioApi }>('/auth/session', { signal }),
  login: (correo: string, contrasena: string, ambito: UsuarioApi['ambito'] = 'global') =>
    solicitar<{ usuario: UsuarioApi; expira: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ correo, contrasena, ambito }) }),
  invitacionInicial: (empresaId: string, operacion: OperacionInvitacion) =>
    solicitar<{ invitacionId: string | null; expira: string | null }>('/invitaciones/inicial', { method: 'POST', body: JSON.stringify({ empresaId, operacion }) }),
  consultarInvitacion: (token: string) =>
    solicitar<{ razonSocial: string }>('/invitaciones/consultar', { method: 'POST', body: JSON.stringify({ token }), redirect: 'error' }),
  aceptarInvitacion: (token: string, contrasena: string, confirmacion: string) =>
    solicitar<void>('/invitaciones/aceptar', { method: 'POST', body: JSON.stringify({ token, contrasena, confirmacion }), redirect: 'error' }),
  logout: () => solicitar<void>('/auth/logout', { method: 'POST', body: '{}' }),
  organizacion: (signal?: AbortSignal) => solicitar<{ organizacion: OrganizacionApi }>('/organizacion', { signal }),
  opcionesActivo: (signal: AbortSignal) => solicitar<OpcionesActivo>('/organizacion/activos/opciones', { signal }),
  activos: (query: string, signal: AbortSignal) => solicitar<PaginaActivos>(`/organizacion/activos?${query}`, { signal }),
  activo: (id: string, signal: AbortSignal) => solicitar<{ activo: ActivoApi }>(`/organizacion/activos/${encodeURIComponent(id)}`, { signal }),
  guardarActivo: (membresiaId: string, datos: DatosActivo, anterior?: ActivoApi) =>
    solicitar<{ activo: ActivoApi }>(anterior ? `/organizacion/activos/${encodeURIComponent(anterior.id)}/editar` : '/organizacion/activos',
      { method: 'POST', body: JSON.stringify({ ...datos, membresiaId, version: anterior?.version }) }),
  eliminarActivo: (membresiaId: string, activo: ActivoApi) => solicitar<void>(`/organizacion/activos/${encodeURIComponent(activo.id)}/eliminar`,
    { method: 'POST', body: JSON.stringify({ membresiaId, version: activo.version }) }),
  opcionesDepartamento: (signal: AbortSignal) => solicitar<OpcionesDepartamento>('/organizacion/departamentos/opciones', { signal }),
  departamentos: (query: string, signal: AbortSignal) => solicitar<PaginaDepartamentos>(`/organizacion/departamentos?${query}`, { signal }),
  departamento: (id: string, signal: AbortSignal) => solicitar<{ departamento: DepartamentoApi }>(`/organizacion/departamentos/${encodeURIComponent(id)}`, { signal }),
  guardarDepartamento: (membresiaId: string, datos: DatosDepartamento, anterior?: DepartamentoApi) =>
    solicitar<{ departamento: DepartamentoApi }>(anterior ? `/organizacion/departamentos/${encodeURIComponent(anterior.id)}/editar` : '/organizacion/departamentos',
      { method: 'POST', body: JSON.stringify({ ...datos, membresiaId, version: anterior?.version }) }),
  eliminarDepartamento: (membresiaId: string, departamento: DepartamentoApi) => solicitar<void>(`/organizacion/departamentos/${encodeURIComponent(departamento.id)}/eliminar`,
    { method: 'POST', body: JSON.stringify({ membresiaId, version: departamento.version }) }),
  procesos: (query: string, signal: AbortSignal) => solicitar<PaginaProcesos>(`/organizacion/procesos?${query}`, { signal }),
  proceso: (id: string, signal: AbortSignal) => solicitar<{ proceso: ProcesoApi }>(`/organizacion/procesos/${encodeURIComponent(id)}`, { signal }),
  guardarProceso: (membresiaId: string, datos: DatosProceso, anterior?: ProcesoApi) =>
    solicitar<{ proceso: ProcesoApi }>(anterior ? `/organizacion/procesos/${encodeURIComponent(anterior.id)}/editar` : '/organizacion/procesos',
      { method: 'POST', body: JSON.stringify({ ...datos, membresiaId, version: anterior?.version }) }),
  eliminarProceso: (membresiaId: string, proceso: ProcesoApi) => solicitar<void>(`/organizacion/procesos/${encodeURIComponent(proceso.id)}/eliminar`,
    { method: 'POST', body: JSON.stringify({ membresiaId, version: proceso.version }) }),
  sedes: (query: string, signal: AbortSignal) => solicitar<PaginaSedes>(`/organizacion/sedes?${query}`, { signal }),
  sede: (id: string, signal: AbortSignal) => solicitar<{ sede: SedeApi }>(`/organizacion/sedes/${encodeURIComponent(id)}`, { signal }),
  guardarSede: (membresiaId: string, datos: DatosSede, anterior?: SedeApi) =>
    solicitar<{ sede: SedeApi }>(anterior ? `/organizacion/sedes/${encodeURIComponent(anterior.id)}/editar` : '/organizacion/sedes',
      { method: 'POST', body: JSON.stringify({ ...datos, membresiaId, version: anterior?.version }) }),
  eliminarSede: (membresiaId: string, sede: SedeApi) => solicitar<void>(`/organizacion/sedes/${encodeURIComponent(sede.id)}/eliminar`,
    { method: 'POST', body: JSON.stringify({ membresiaId, version: sede.version }) }),
  editarOrganizacion: (datos: Pick<OrganizacionApi, 'version' | 'nombreComercial' | 'correoContacto' | 'telefono'> & { membresiaId: string }) =>
    solicitar<{ organizacion: OrganizacionApi }>('/organizacion/editar', { method: 'POST', body: JSON.stringify(datos) }),
  empresas: (query: string, signal?: AbortSignal) => solicitar<PaginaEmpresas>(`/administracion/empresas?${query}`, { signal }),
  empresa: (id: string, signal?: AbortSignal) => solicitar<{ empresa: EmpresaApi; administradorInicial: AdministradorInicial | null }>(`/administracion/empresas/${encodeURIComponent(id)}`, { signal }),
  crearEmpresa: (datos: AltaEmpresaApi) => solicitar<{ empresa: EmpresaApi }>('/administracion/empresas', { method: 'POST', body: JSON.stringify(datos) }),
};
