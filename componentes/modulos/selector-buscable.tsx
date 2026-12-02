"use client";

import { useId, useState } from "react";

// El consumidor entrega únicamente opciones autorizadas de la empresa activa.
// Usar key={empresaActual} al cambiar de empresa para reiniciar la búsqueda.
export function SelectorBuscable({ etiqueta, opciones, seleccion, cambiar, multiple = false, requerido = false, nombre }: {
  etiqueta: string; opciones: { id: string; nombre: string }[]; seleccion: string[];
  cambiar: (ids: string[]) => void; multiple?: boolean; requerido?: boolean; nombre: string;
}) {
  const id = useId();
  const [busqueda, setBusqueda] = useState("");
  const unicas = [...new Map(opciones.map(o => [o.id, o])).values()];
  const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
  const visibles = unicas.filter(o => normalizar(o.nombre).includes(normalizar(busqueda)));
  return <fieldset className="min-w-0 rounded-lg border border-slate-200 p-3">
    <legend className="font-semibold">{etiqueta}{requerido ? " *" : ""}</legend>
    <div className="nero-campo"><label htmlFor={id}>Buscar {etiqueta.toLocaleLowerCase()}</label><input id={id} ref={elemento => { elemento?.setCustomValidity(seleccion.some(v => !unicas.some(o => o.id === v)) ? "Revisa las opciones seleccionadas." : requerido && !seleccion.length ? "Selecciona al menos una opción." : ""); }} type="search" value={busqueda} onChange={e => setBusqueda(e.target.value)} /></div>
    <div className="my-3 max-h-60 space-y-2 overflow-y-auto">{visibles.map(o => <label key={o.id} className="flex items-center gap-2"><input type={multiple ? "checkbox" : "radio"} name={id} checked={seleccion.includes(o.id)} onChange={e => cambiar(multiple ? e.target.checked ? [...new Set([...seleccion, o.id])] : seleccion.filter(v => v !== o.id) : [o.id])} />{o.nombre}</label>)}{!visibles.length && <p role="status">No hay opciones disponibles para esta búsqueda.</p>}</div>
    {seleccion.map(valor => <div className="flex items-center justify-between gap-2" key={valor}><input type="hidden" name={nombre} value={valor} /><span>{unicas.find(o => o.id === valor)?.nombre || "Selección no disponible"}</span><button type="button" className="nero-enlace" aria-label={"Quitar " + (unicas.find(o => o.id === valor)?.nombre || "selección")} onClick={() => cambiar(seleccion.filter(v => v !== valor))}>Quitar</button></div>)}
    {!seleccion.length && <p className="nero-texto-secundario">{requerido ? "Selecciona al menos una opción antes de guardar." : "Sin selección."}</p>}
  </fieldset>;
}
