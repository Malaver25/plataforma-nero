"use client";

import { useState } from "react";
import { useDemo } from "@/contexto/demostracion";
import { destinatariosDocumento } from "@/modulos/documentacion-personas";

export default function DestinatariosDocumento({ valor, cambiar }: { valor: string; cambiar: (valor: string) => void }) {
  const { empresaActual, usuarios, sedes, puestos } = useDemo();
  const [busqueda, setBusqueda] = useState("");
  const [sede, setSede] = useState("");
  const [puesto, setPuesto] = useState("");
  const [marcados, setMarcados] = useState<string[]>([]);
  const seleccionados = destinatariosDocumento({ persona: valor });
  const equipo = usuarios.filter(usuario => usuario.empresaId === empresaActual);
  const puestosEmpresa = puestos.filter(item => item.empresaId === empresaActual);
  const normalizar = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().trim();
  const disponibles = equipo.filter(usuario => {
    const asignado = puestosEmpresa.find(item => item.id === usuario.puestoId);
    return !seleccionados.includes(usuario.id) && normalizar(usuario.nombre).includes(normalizar(busqueda)) && (!sede || asignado?.sedeId === sede) && (!puesto || asignado?.id === puesto);
  });
  const paraAgregar = disponibles.filter(usuario => marcados.includes(usuario.id));

  return <fieldset className="nero-seccion min-w-0" aria-describedby="destinatarios-ayuda">
    <legend className="font-semibold">Destinatarios *</legend>
    <p id="destinatarios-ayuda" className="nero-texto-secundario">Selecciona al menos una persona de la empresa activa. Los filtros no eliminan destinatarios seleccionados. La sede se obtiene del puesto asignado.</p>
    {seleccionados.map(id => <input key={id} type="hidden" name="persona" value={id} />)}
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
      <section className="min-w-0 rounded-lg border border-slate-300 p-4" aria-label="Buscar y filtrar destinatarios">
        <h3>Buscar y filtrar destinatarios</h3>
        <div className="nero-campo"><label htmlFor="destinatarios-busqueda">Buscar por nombre</label><input id="destinatarios-busqueda" type="search" value={busqueda} onChange={event => { setBusqueda(event.target.value); setMarcados([]); }} /></div>
        <div className="nero-campo"><label htmlFor="destinatarios-sede">Filtrar por sede</label><select id="destinatarios-sede" value={sede} onChange={event => { setSede(event.target.value); setPuesto(""); setMarcados([]); }}><option value="">Todas las sedes</option>{sedes.filter(item => item.empresaId === empresaActual).map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select></div>
        <div className="nero-campo"><label htmlFor="destinatarios-puesto">Filtrar por puesto</label><select id="destinatarios-puesto" value={puesto} onChange={event => { setPuesto(event.target.value); setMarcados([]); }}><option value="">Todos los puestos</option>{puestosEmpresa.filter(item => !sede || item.sedeId === sede).map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}</select></div>
      </section>
      <section className="min-w-0 rounded-lg border border-slate-300 p-4" aria-label="Destinatarios disponibles">
        <h3>Destinatarios disponibles ({disponibles.length})</h3>
        <ul className="max-h-72 space-y-3 overflow-y-auto">{disponibles.map(usuario => <li key={usuario.id}><label className="nero-casilla"><input type="checkbox" checked={marcados.includes(usuario.id)} onChange={event => setMarcados(actual => event.target.checked ? [...actual, usuario.id] : actual.filter(id => id !== usuario.id))} /><span className="min-w-0 break-words">{usuario.nombre}</span></label></li>)}</ul>
        {!disponibles.length && <p role="status">No hay destinatarios disponibles con estos filtros.</p>}
        <button type="button" className="nero-boton mt-4" disabled={!paraAgregar.length} onClick={() => { cambiar([...new Set([...seleccionados, ...paraAgregar.map(usuario => usuario.id)])].join("|")); setMarcados([]); }}>Agregar seleccionados ({paraAgregar.length})</button>
      </section>
      <section className="min-w-0 rounded-lg border border-slate-300 p-4" aria-label="Destinatarios seleccionados">
        <h3>Destinatarios seleccionados ({seleccionados.length})</h3>
        {!seleccionados.length && <p role="status">Todavía no hay destinatarios seleccionados.</p>}
        <ul className="max-h-72 space-y-3 overflow-y-auto">{seleccionados.map(id => {
          const nombre = equipo.find(usuario => usuario.id === id)?.nombre || "Destinatario no disponible en esta empresa";
          return <li key={id} className="flex items-start justify-between gap-3"><span className="min-w-0 break-words">{nombre}</span><button type="button" className="nero-enlace shrink-0" aria-label={"Quitar a " + nombre} onClick={() => cambiar(seleccionados.filter(actual => actual !== id).join("|"))}>Quitar</button></li>;
        })}</ul>
      </section>
    </div>
  </fieldset>;
}
