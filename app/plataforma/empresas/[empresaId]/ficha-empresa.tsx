"use client";
import { Carga } from "@/componentes/estructura/skeleton";
import InvitacionInicial from "./invitacion-inicial";
import Link from 'next/link';
import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDemo } from '@/contexto/demostracion';
import { api, modo } from '@/api/cliente';
import { useConsultaApi } from '@/api/consultas';
import { useFormatoFechas } from '@/componentes/modulos/formato-fechas';
import type { ReactNode } from 'react';
type Datos = { id: string; razonSocial: string; nombreComercial: string | null; ruc: string; estado: string; monedaBase: string; zonaHoraria?: string; fechaCreacion?: string; administrador?: string; correo?: string };
export default function FichaEmpresa({ id }: { id: string }) { return modo === 'api' ? <FichaApi id={id} /> : <FichaDemo id={id} />; }
function FichaApi({ id }: { id: string }) {
  const [mensaje, setMensaje] = useState({ texto: '', fallo: false });
  const cargar = useCallback((signal: AbortSignal) => api.empresa(id, signal), [id]); const { data, error, cargando, reintentar } = useConsultaApi(id, cargar);
  if (cargando) return <Carga vista="detalle" etiqueta="Cargando ficha de empresa" />;
  if (!data) return <main className="nero-tarjeta"><h1>Empresa no disponible</h1><p role="alert">{error}</p><button onClick={reintentar} className="nero-boton nero-secundario">Reintentar</button><Link href="/plataforma/empresas" className="nero-enlace">Volver a empresas</Link></main>;
  return <Ficha datos={data.empresa} real>
    {mensaje.texto && <p role={mensaje.fallo ? 'alert' : 'status'} className={mensaje.fallo ? 'nero-error' : ''}>{mensaje.texto}</p>}
    <InvitacionInicial empresaId={id} administrador={data.administradorInicial}
      actualizar={(texto, fallo) => { setMensaje({ texto, fallo }); reintentar(); }} />
  </Ficha>;
}
function FichaDemo({ id }: { id: string }) {
  const { empresas, seleccionarEmpresa } = useDemo(); const router = useRouter(); const [error, setError] = useState(''); const e = empresas.find(item => item.id === id);
  if (!e) return <main className="nero-tarjeta"><h1>Empresa no disponible</h1><p>Los datos de prueba se conservan en este navegador hasta restablecer la demo o borrar su almacenamiento.</p><Link href="/plataforma/empresas" className="nero-enlace">Volver a empresas</Link></main>;
  return <Ficha datos={{ ...e, monedaBase: e.perfil.moneda }} error={error} abrir={() => { const r = seleccionarEmpresa(id); if (r.error) setError(r.error); else router.push('/gestion/organizacion'); }} />;
}
function Ficha({ datos: e, real = false, error, abrir, children }: { datos: Datos; real?: boolean; error?: string; abrir?: () => void; children?: ReactNode }) {
  const fecha = useFormatoFechas();
  const estado = e.estado[0].toUpperCase() + e.estado.slice(1);
  return <main><Link href="/plataforma/empresas" className="nero-enlace">← Volver a empresas</Link><div className="nero-titulo"><div><h1>{e.nombreComercial || e.razonSocial}</h1><p>{real ? 'Ficha administrativa de la empresa.' : 'Configuración y administrador de la empresa.'}</p></div><span className="nero-estado" data-estado={estado}>{estado}</span></div>
    <div className="nero-columnas"><section className="nero-tarjeta"><h2>Datos de la empresa</h2><dl className="nero-datos"><div><dt>Razón social</dt><dd>{e.razonSocial}</dd></div><div><dt>Nombre comercial</dt><dd>{e.nombreComercial || 'Sin nombre comercial'}</dd></div><div><dt>{real ? 'RUC' : 'RUC · identificación de ejemplo'}</dt><dd>{e.ruc}</dd></div>{!real && <div><dt>País</dt><dd>Perú</dd></div>}<div><dt>Moneda base</dt><dd>{e.monedaBase}</dd></div>
      {real && <><div><dt>Identificador</dt><dd className="break-all">{e.id}</dd></div><div><dt>Zona horaria</dt><dd>{e.zonaHoraria}</dd></div><div><dt>Fecha de creación</dt><dd>{fecha(e.fechaCreacion)}</dd></div></>}
    </dl></section><section className="nero-tarjeta"><h2>Administrador e invitación</h2>
      {real ? children : <><dl className="nero-datos"><div><dt>Nombre completo</dt><dd>{e.administrador}</dd></div><div><dt>Correo electrónico</dt><dd>{e.correo}</dd></div><div><dt>Invitación de prueba</dt><dd>{estado === 'Activa' ? 'Aceptada' : 'Pendiente de aceptación'}</dd></div></dl>{estado === 'Pendiente' && <div className="nero-acciones"><Link href={`/aceptar-invitacion?empresa=${e.id}`} className="nero-boton">Probar invitación</Link></div>}{estado === 'Activa' && <div className="nero-acciones"><button className="nero-boton" onClick={abrir}>Abrir empresa en la demo</button></div>}</>}
      {error && <p className="nero-error" role="alert">{error}</p>}
    </section></div>
  </main>;
}
