"use client";

import { useId, useState, type ReactNode } from "react";

// El consumidor entrega únicamente opciones autorizadas de la empresa activa.
// Usar key={empresaActual} al cambiar de empresa para reiniciar la búsqueda.
export function SelectorBuscable({ etiqueta, opciones, seleccion, cambiar, multiple = false, requerido = false, nombre, columnas, filtrar, minimoBusqueda = 0, compacto = false }: {
  etiqueta: string; opciones: { id: string; nombre: string }[]; seleccion: string[];
  cambiar: (ids: string[]) => void; multiple?: boolean; requerido?: boolean; nombre: string;
  columnas?: { titulo: string; contenido: (id: string) => ReactNode }[];
  filtrar?: (id: string) => boolean;
  minimoBusqueda?: number;
  compacto?: boolean;
}) {
  const id = useId();
  const compactoIndividual = compacto && !multiple;
  const [busqueda, setBusqueda] = useState("");
  const unicas = [...new Map(opciones.map(o => [o.id, o])).values()];
  const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
  const visibles = busqueda.trim().length < minimoBusqueda ? [] : unicas.filter(o => (!filtrar || filtrar(o.id)) && normalizar(o.nombre).includes(normalizar(busqueda.trim())));
  const contenido = <fieldset className="min-w-0 rounded-lg border border-slate-200 p-3">
    <legend className="font-semibold">{etiqueta}{requerido ? " *" : ""}</legend>
    {minimoBusqueda > 0 && <p className="nero-texto-secundario">Escribe al menos {minimoBusqueda} caracteres del nombre o documento para buscar.</p>}
    <div className="nero-campo"><label htmlFor={id}>Buscar {etiqueta.toLocaleLowerCase()}</label><input id={id} ref={elemento => { elemento?.setCustomValidity(seleccion.some(v => !unicas.some(o => o.id === v)) ? "Revisa las opciones seleccionadas." : requerido && !seleccion.length ? "Selecciona al menos una opción." : ""); }} type="search" value={busqueda} onChange={e => setBusqueda(e.target.value)} /></div>
    {columnas && multiple && <div className="nero-acciones"><button type="button" className="nero-enlace" onClick={() => cambiar([...new Set([...seleccion, ...visibles.map(o => o.id)])])}>Seleccionar todos los resultados</button><button type="button" className="nero-enlace" onClick={() => cambiar([])}>Deseleccionar todos</button></div>}
    <div className="my-3 max-h-60 space-y-2 overflow-auto">{columnas ? <table className="nero-tabla"><thead><tr><th>Asignación</th><th>Trabajador</th>{columnas.map(c => <th key={c.titulo}>{c.titulo}</th>)}</tr></thead><tbody>{visibles.map(o => <tr key={o.id}><td><input aria-label={"Asignar " + o.nombre} type="checkbox" checked={seleccion.includes(o.id)} onChange={e => cambiar(e.target.checked ? [...new Set([...seleccion, o.id])] : seleccion.filter(v => v !== o.id))} /></td><td>{o.nombre}</td>{columnas.map(c => <td key={c.titulo}>{c.contenido(o.id)}</td>)}</tr>)}</tbody></table> : visibles.map(o => <label key={o.id} className="flex items-center gap-2"><input type={multiple ? "checkbox" : "radio"} name={id} checked={seleccion.includes(o.id)} onChange={e => {
      cambiar(multiple ? e.target.checked ? [...new Set([...seleccion, o.id])] : seleccion.filter(v => v !== o.id) : [o.id]);
      if (compactoIndividual) {
        const panel = e.currentTarget.closest("details");
        if (panel) { panel.open = false; panel.querySelector("summary")?.focus(); }
      }
    }} />{o.nombre}</label>)}{!visibles.length && <p role="status">No hay opciones disponibles para esta búsqueda.</p>}</div>
    {!compactoIndividual && seleccion.map(valor => <div className="flex items-center justify-between gap-2" key={valor}><input type="hidden" name={nombre} value={valor} /><span>{unicas.find(o => o.id === valor)?.nombre || "Selección no disponible"}</span><button type="button" className="nero-enlace" aria-label={"Quitar " + (unicas.find(o => o.id === valor)?.nombre || "selección")} onClick={() => cambiar(seleccion.filter(v => v !== valor))}>Quitar</button></div>)}
    {!seleccion.length && <p className="nero-texto-secundario">{requerido ? "Selecciona al menos una opción antes de guardar." : "Sin selección."}</p>}
  </fieldset>;
  if (!compactoIndividual) return contenido;
  return <details className="relative max-w-lg rounded-lg border border-slate-300 bg-white" onKeyDown={e => { if (e.key === "Escape") { e.currentTarget.open = false; e.currentTarget.querySelector("summary")?.focus(); } }}>
    <summary className="cursor-pointer px-4 py-2.5 text-sm font-semibold">{etiqueta}: {unicas.find(o => seleccion.includes(o.id))?.nombre || "Seleccionar"}</summary>
    <div className="p-2">{contenido}{seleccion.length > 0 && <button type="button" className="nero-enlace mt-2" onClick={() => cambiar([])}>Quitar selección</button>}</div>
    {seleccion.map(valor => <input key={valor} type="hidden" name={nombre} value={valor} />)}
  </details>;
}
