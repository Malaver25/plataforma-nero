"use client";
import { Carga } from "@/componentes/estructura/skeleton";
import Link from 'next/link';
import { useCallback, useState } from 'react';
import { useDemo } from '@/contexto/demostracion';
import { useAccesoApi } from '@/contexto/acceso-api';
import { api, modo } from '@/api/cliente';
import { useConsultaApi, useDebounce } from '@/api/consultas';
import { Paginacion } from '@/componentes/modulos/presentacion-compartida';
type Fila = { id: string; razonSocial: string; nombreComercial: string | null; ruc: string; estado: string; administrador?: string; correo?: string; monedaBase?: string };
export default function EmpresasPage() { return modo === 'api' ? <EmpresasApi /> : <EmpresasDemo />; }
function EmpresasDemo() {
  const { empresas } = useDemo(); const [busqueda, setBusqueda] = useState(''), [estado, setEstado] = useState('');
  const visibles = empresas.filter(e => `${e.razonSocial} ${e.nombreComercial} ${e.ruc}`.toLowerCase().includes(busqueda.trim().toLowerCase()) && (!estado || e.estado === estado));
  return <Directorio empresas={visibles} busqueda={busqueda} buscar={setBusqueda} estado={estado} filtrar={setEstado} crear resumen={[['Total de empresas', empresas.length], ['Activas', empresas.filter(e => e.estado === 'Activa').length], ['Pendientes de activación', empresas.filter(e => e.estado === 'Pendiente').length]]} />;
}
function EmpresasApi() {
  const acceso = useAccesoApi(); const [busqueda, setBusqueda] = useState(''), [estado, setEstado] = useState(''), [pagina, setPagina] = useState(1);
  const texto = useDebounce(busqueda);
  const query = new URLSearchParams({ buscar: texto, pagina: String(pagina), limite: '20', ...(estado ? { estado } : {}) }).toString();
  const cargar = useCallback((signal: AbortSignal) => api.empresas(query, signal), [query]);
  const { data, error, cargando, reintentar } = useConsultaApi(query, cargar);
  return <Directorio real empresas={data?.empresas ?? []} busqueda={busqueda} buscar={v => { setBusqueda(v); setPagina(1); }} estado={estado} filtrar={v => { setEstado(v); setPagina(1); }} crear={Boolean(acceso?.usuario?.permisos.includes('empresas.crear'))} cargando={cargando || texto !== busqueda} error={error} reintentar={reintentar}
    resumen={data ? [['Empresas encontradas', data.total], ['En esta página', data.empresas.length], ['Página', data.pagina]] : []}
    paginacion={data && <Paginacion total={data.total} pagina={data.pagina} cambiar={setPagina} singular="empresa" plural="empresas" porPagina={20} />} />;
}
function Directorio({ empresas, busqueda, buscar, estado, filtrar, resumen, crear, real = false, cargando, error, reintentar, paginacion }: {
  empresas: Fila[]; busqueda: string; buscar: (v: string) => void; estado: string; filtrar: (v: string) => void; resumen: [string, number][]; crear: boolean; real?: boolean; cargando?: boolean; error?: string; reintentar?: () => void; paginacion?: React.ReactNode;
}) {
  return <main>
    <div className="nero-titulo"><div><h1>Empresas</h1><p>Administra las empresas y el acceso de sus responsables.</p></div>{crear && <Link href="/plataforma/empresas/nueva" className="nero-boton">+ Crear empresa</Link>}</div>
    {real && cargando && !resumen.length ? <Carga vista="indicadores" etiqueta="Cargando resumen" /> : <dl className="nero-resumen">{resumen.map(([titulo, valor]) => <div className="nero-tarjeta" key={titulo}><dt>{titulo}</dt><dd>{valor}</dd></div>)}</dl>}
    <section className="nero-tarjeta" aria-label="Directorio de empresas"><div className="nero-filtros">
      <div><label htmlFor="buscar">Buscar empresa</label><input id="buscar" type="search" placeholder="Nombre o RUC" maxLength={160} value={busqueda} onChange={e => buscar(e.target.value)} /></div>
      <div><label htmlFor="estado">Estado</label><select id="estado" value={estado} onChange={e => filtrar(e.target.value)}><option value="">Todos los estados</option><option value={real ? 'activa' : 'Activa'}>Activa</option><option value={real ? 'pendiente' : 'Pendiente'}>Pendiente</option>{real && <option value="inactiva">Inactiva</option>}</select></div></div>
      {cargando ? <Carga vista="tabla" etiqueta="Cargando empresas" /> : error ? <div role="alert"><p>{error}</p><button className="nero-boton nero-secundario" onClick={reintentar}>Reintentar</button></div> : <>
        <div className="nero-tabla"><table><caption className="sr-only">{real ? 'Empresas registradas' : 'Empresas de demostración'}</caption><thead><tr><th scope="col">Empresa</th><th scope="col">RUC</th><th scope="col">{real ? 'Moneda base' : 'Administrador'}</th><th scope="col">Estado</th><th scope="col">Detalle</th></tr></thead>
          <tbody>{empresas.map(e => { const etiqueta = e.estado[0].toUpperCase() + e.estado.slice(1); return <tr key={e.id}><td><strong>{e.nombreComercial || e.razonSocial}</strong><small>{e.razonSocial}</small></td><td>{e.ruc}</td><td>{real ? e.monedaBase : <>{e.administrador}<small>{e.correo}</small></>}</td><td><span className="nero-estado" data-estado={etiqueta}>{etiqueta}</span></td><td><Link className="nero-enlace" href={`/plataforma/empresas/${e.id}`} aria-label={`Ver ${e.razonSocial}`}>Ver empresa →</Link></td></tr>; })}</tbody></table></div>
        {empresas.length === 0 && <p className="nero-vacio" role="status">No hay empresas que coincidan con la búsqueda.</p>}{paginacion}
      </>}
    </section>
  </main>;
}
