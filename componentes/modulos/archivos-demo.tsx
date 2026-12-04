"use client";
import { useId } from "react";

export function ArchivosDemo({ archivos, cambiar, error, etiqueta = "Evidencias y archivos" }: { archivos: File[]; cambiar: (archivos: File[]) => void; error: (mensaje: string) => void; etiqueta?: string }) {
  const id = useId();
  return <><div className="nero-campo"><label htmlFor={id}>{etiqueta}</label><input id={id} type="file" multiple aria-describedby={id + "ayuda"} onChange={(event) => {
      const seleccion = Array.from(event.target.files || []);
      if (seleccion.length + archivos.length > 5 || seleccion.some((archivo) => archivo.size > 10 * 1024 * 1024)) { error("Adjunta hasta 5 archivos de un máximo de 10 MB cada uno."); event.target.value = ""; return; }
      cambiar([...archivos, ...seleccion]); error(""); event.target.value = "";
    }} /><small id={id + "ayuda"}>Hasta 5 archivos, 10 MB cada uno. Se guardan en este navegador; usa solo archivos ficticios. No se suben a un servidor.</small></div>
    <ul className="nero-archivos">{archivos.map((archivo, indice) => <li key={indice}><span>{archivo.name}</span><button className="nero-enlace" type="button" onClick={() => cambiar(archivos.filter((_, posicion) => posicion !== indice))} aria-label={"Quitar " + archivo.name}>Quitar</button></li>)}</ul></>;
}
