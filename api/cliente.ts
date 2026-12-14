import type { AltaEmpresaApi, EmpresaApi, PaginaEmpresas, UsuarioApi } from './contratos';
export const modo = process.env.NEXT_PUBLIC_AYTANA_MODE ?? 'demo';
export function configuracionApi() {
  if (modo !== 'api') throw new Error('Modo API no configurado.');
  const url = new URL(process.env.NEXT_PUBLIC_AYTANA_API_URL ?? '');
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname.replace(/\/$/, '') !== '/api/v1') throw new Error('Configuración API inválida.');
  if (typeof window !== 'undefined' && (url.hostname !== window.location.hostname || url.protocol !== window.location.protocol)) throw new Error('Frontend y API deben usar el mismo nombre de host y protocolo.');
  return url.toString().replace(/\/$/, '');
}
export class ErrorHttp extends Error { constructor(public status: number, mensaje: string, public reintentarEn = 0) { super(mensaje); } }
export function mensajeApi(error: unknown): string {
  return error instanceof ErrorHttp ? error.message : 'No se pudo contactar con la API. Comprueba la configuración y el servidor; no se utilizarán datos demo.';
}
const esperas = new Map<string, number>();
function grupo(ruta: string, metodo?: string) {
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
    if (respuesta.status === 429) {
      const valor = respuesta.headers.get('Retry-After')?.trim() ?? '';
      const fecha = /^\d+$/.test(valor) ? Date.now() + Number(valor) * 1000 : Date.parse(valor);
      const hasta = Math.max(esperas.get(clave) ?? 0, Number.isFinite(fecha) ? fecha : Date.now() + 60000);
      esperas.set(clave, hasta);
      throw limite(hasta);
    }
    if (respuesta.status === 401 && ruta !== '/auth/login') window.dispatchEvent(new Event('aytana:sesion-expirada'));
    const mensajes: Record<number, string> = {
      400: 'Revisa los datos introducidos.', 401: ruta === '/auth/login' ? 'Credenciales o tipo de acceso no válidos.' : 'La sesión ha expirado o fue revocada. Inicia sesión nuevamente.',
      403: 'No tienes permiso para realizar esta operación.', 404: 'Empresa no disponible.',
      409: 'El RUC o correo ya está registrado. No se ha creado otra empresa; reutilizar una cuenta existente todavía no está habilitado.',
      429: 'Demasiadas solicitudes. Espera antes de volver a intentarlo.',
    };
    throw new ErrorHttp(respuesta.status, mensajes[respuesta.status] ?? 'El servidor no pudo completar la solicitud.');
  }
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
  sesion: (signal?: AbortSignal) => solicitar<{ usuario: UsuarioApi }>('/auth/session', { signal }),
  login: (correo: string, contrasena: string, ambito: UsuarioApi['ambito'] = 'global') =>
    solicitar<{ usuario: UsuarioApi; expira: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ correo, contrasena, ambito }) }),
  logout: () => solicitar<void>('/auth/logout', { method: 'POST', body: '{}' }),
  empresas: (query: string, signal?: AbortSignal) => solicitar<PaginaEmpresas>(`/administracion/empresas?${query}`, { signal }),
  empresa: (id: string, signal?: AbortSignal) => solicitar<{ empresa: EmpresaApi }>(`/administracion/empresas/${encodeURIComponent(id)}`, { signal }),
  crearEmpresa: (datos: AltaEmpresaApi) => solicitar<{ empresa: EmpresaApi }>('/administracion/empresas', { method: 'POST', body: JSON.stringify(datos) }),
};
