"use client";
import { ComprobandoSesion } from "@/componentes/estructura/comprobando-sesion";
import Link from 'next/link';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { api, ErrorHttp, mensajeApi } from '@/api/cliente';
import type { UsuarioApi, UsuarioEmpresaApi } from '@/api/contratos';

// Registrar únicamente rutas con API y permiso empresarial aprobados. Nunca inferirlos del catálogo demo.
const integraciones: readonly { modulo: string; ruta: string; permisos: string[]; titulo: string }[] = [
  { modulo: 'organizacion', ruta: '/empresa/organizacion/normas', permisos: ['normas.consultar'], titulo: 'Normas y objetivos' },
  { modulo: 'organizacion', ruta: '/empresa/organizacion', permisos: ['organizacion.consultar'], titulo: 'Organizaciones' },
  { modulo: 'organizacion', ruta: '/empresa/organizacion/sedes', permisos: ['sedes.consultar'], titulo: 'Sedes' },
  { modulo: 'organizacion', ruta: '/empresa/organizacion/procesos', permisos: ['procesos.consultar','sedes.consultar'], titulo: 'Procesos' },
  { modulo: 'organizacion', ruta: '/empresa/organizacion/departamentos', permisos: ['departamentos.consultar','procesos.consultar','sedes.consultar'], titulo: 'Departamentos' },
  { modulo: 'organizacion', ruta: '/empresa/organizacion/activos', permisos: ['activos.consultar','sedes.consultar'], titulo: 'Activos' },
  { modulo: 'organizacion', ruta: '/empresa/organizacion/personalizacion', permisos: ['personalizacion.consultar'], titulo: 'Personalización de interfaz' },
  { modulo: 'organizacion', ruta: '/empresa/organizacion/configuracion', permisos: ['organizacion.consultar', 'organizacion.configurar'], titulo: 'Configuración' },
];
export function apartadosEmpresariales(usuario: UsuarioEmpresaApi, modulo: string) {
  return integraciones.filter(i => i.modulo === modulo && i.permisos.every(p => usuario.permisos.includes(p)));
}
export function rutaEmpresarial(usuario: UsuarioEmpresaApi, modulo: string) {
  return apartadosEmpresariales(usuario, modulo)[0]?.ruta;
}
type Acceso = { activada: boolean; finalizarActivacion: () => void; usuario: UsuarioApi | null; iniciar: (correo: string, clave: string, ambito: UsuarioApi['ambito']) => Promise<void>; salir: () => Promise<void> };
const Contexto = createContext<Acceso | null>(null);
export const useAccesoApi = () => useContext(Contexto);
export function ProveedorApi({ children }: { children: ReactNode }) {
  const ruta = usePathname(), router = useRouter();
  const publica = ruta === '/login' || ruta === '/aceptar-invitacion';
  const [estado, setEstado] = useState<{ usuario: UsuarioApi | null; cargando: boolean; error: string; espera?: number }>({ usuario: null, cargando: true, error: '' });
  const [revision, setRevision] = useState(0);
  const [activada, setActivada] = useState(false);
  const secuencia = useRef(0);
  const ultimaConsulta = useRef(0);
  const verificar = useCallback((signal?: AbortSignal) => {
    ultimaConsulta.current = Date.now();
    const numero = ++secuencia.current;
    return api.sesion(signal).then(({ usuario }) => { if (!signal?.aborted && numero === secuencia.current) setEstado({ usuario, cargando: false, error: '' }); })
      .catch(e => { if (!signal?.aborted && numero === secuencia.current) setEstado(anterior => ({ usuario: e instanceof ErrorHttp && e.status === 429 ? anterior.usuario : null, cargando: false, error: e instanceof ErrorHttp && e.status === 401 ? '' : mensajeApi(e), espera: e instanceof ErrorHttp ? e.reintentarEn : 0 })); });
  }, []);
  useEffect(() => {
    const control = new AbortController(); queueMicrotask(() => { if (!control.signal.aborted) void verificar(control.signal); });
    const foco = () => { if (Date.now() - ultimaConsulta.current >= 30000) void verificar(control.signal); };
    const expirada = () => { secuencia.current++; setEstado({ usuario: null, cargando: false, error: '' }); };
    window.addEventListener('focus', foco); window.addEventListener('aytana:sesion-expirada', expirada);
    return () => { control.abort(); window.removeEventListener('focus', foco); window.removeEventListener('aytana:sesion-expirada', expirada); };
  }, [verificar, revision]);
  useEffect(() => {
    const control = new AbortController();
    if (ultimaConsulta.current && Date.now() - ultimaConsulta.current >= 30000) {
      void verificar(control.signal);
    }
    return () => control.abort();
  }, [ruta, verificar]);
  useEffect(() => {
    if (estado.cargando || estado.error) return;
    if (!estado.usuario && !publica) router.replace('/login');
    if (estado.usuario && (ruta === '/login' || ruta === '/plataforma' || ruta === '/')) {
      router.replace(estado.usuario.ambito === 'empresarial' ? '/empresa' : '/plataforma/empresas');
    }
  }, [estado, publica, ruta, router]);
  useEffect(() => {
    if (!estado.espera) return;
    const timer = setTimeout(() => setEstado(actual => ({ ...actual, espera: 0 })), Math.max(0, estado.espera - Date.now()));
    return () => clearTimeout(timer);
  }, [estado.espera]);
  async function iniciar(correo: string, clave: string, ambito: UsuarioApi['ambito']) {
    secuencia.current++;
    const { usuario } = await api.login(correo, clave, ambito);
    setActivada(false);
    ultimaConsulta.current = Date.now();
    setEstado({ usuario, cargando: false, error: '' });
  }
  async function salir() {
    secuencia.current++;
    try { await api.logout(); }
    catch (e) { if (!(e instanceof ErrorHttp && e.status === 401)) throw e; }
    secuencia.current++; setEstado({ usuario: null, cargando: false, error: '' }); router.replace('/login');
  }
  const contexto = { usuario: estado.usuario, iniciar, salir, activada, finalizarActivacion() {
    setActivada(true);
    router.replace('/login');
  } };
  if (estado.cargando) return <ComprobandoSesion />;
  if (estado.error) return <Contexto.Provider value={contexto}><main className="nero-acceso"><section className="nero-tarjeta"><h1>Verificación de sesión</h1><p role="alert">{estado.error}</p><button className="nero-boton" disabled={Boolean(estado.espera)} onClick={() => setRevision(v => v + 1)}>Reintentar</button>{estado.usuario && <SalidaApi />}</section></main></Contexto.Provider>;
  if (!estado.usuario) return <Contexto.Provider value={contexto}>{publica ? children : <p role="status">Volviendo al inicio de sesión…</p>}</Contexto.Provider>;
  const permiso = ruta === '/plataforma/empresas/nueva' ? 'empresas.crear' : 'empresas.consultar';
  const permitida = /^\/plataforma\/empresas(?:\/nueva|\/[0-9a-f-]{36})?$/i.test(ruta);
  const usuario = estado.usuario;
  const global = usuario.ambito === 'global';
  const inicio = global ? '/plataforma/empresas' : '/empresa';
  const panel = usuario.ambito === 'empresarial' && usuario.empresaId && usuario.membresiaId &&
    usuario.razonSocial && usuario.nombre && usuario.correo && usuario.rol &&
    (ruta === '/empresa' || integraciones.some(i => i.ruta === ruta && i.permisos.every(p => usuario.permisos.includes(p))));
  const autorizada = panel || (permitida && global && usuario.permisos.includes(permiso));
  if (ruta === '/login' || ruta === '/plataforma' || ruta === '/') return <ComprobandoSesion />;
  return (
    <Contexto.Provider value={contexto}>
      {autorizada ? children : (
        <main className="nero-acceso">
          <section className="nero-tarjeta">
            <h1>Acceso restringido</h1>
            <p>{ruta === '/aceptar-invitacion'
              ? 'Cierra tu sesión antes de aceptar una invitación.'
              : 'Esta vista no está disponible para tu sesión.'}</p>
            <div className="nero-acciones">
              {inicio !== ruta && <Link href={inicio} className="nero-enlace">Volver al panel</Link>}
              <SalidaApi />
            </div>
          </section>
        </main>
      )}
    </Contexto.Provider>
  );
}
export function SalidaApi() {
  const acceso = useAccesoApi(); const [error, setError] = useState(''); const [ocupado, setOcupado] = useState(false);
  return <><button className="nero-enlace" disabled={ocupado} onClick={async () => { setOcupado(true); setError(''); try { await acceso?.salir(); } catch (e) { setError(mensajeApi(e)); } finally { setOcupado(false); } }}>Cerrar sesión</button>{error && <p role="alert">{error}</p>}</>;
}
