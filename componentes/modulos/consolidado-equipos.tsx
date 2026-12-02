"use client";

import { useId, useState, type FormEvent } from "react";
import { useModulosDemo } from "@/contexto/modulos-demo";
import { claveEquipo, columnasEquipo, resumenEquipo } from "@/modulos/equipos-contratistas";
import { ModalRegistro } from "./acciones-registro";
import { SelectorBuscable } from "./selector-buscable";
import { useFechaActual } from "./fecha-actual";
import { descargar } from "./pantalla-modulo";

export function ConsolidadoEquipos() {
  const { registros } = useModulosDemo();
  const equipos = registros.filter(r => r.clave === claveEquipo && !r.archivado);
  const [vista, setVista] = useState<"tabla" | "pdf" | null>(null);
  const [todos, setTodos] = useState(true);
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [generando, setGenerando] = useState(false);
  const hoy = useFechaActual(), id = useId();
  const elegidos = todos ? equipos : equipos.filter(e => seleccion.includes(e.id));
  function abrir(v: "tabla" | "pdf") { setVista(v); setTodos(true); setSeleccion([]); setError(""); }
  async function generar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const actividad = String(new FormData(event.currentTarget).get("actividad") || "").trim();
    if (!elegidos.length) { setError("Selecciona al menos un equipo o herramienta."); return; }
    if (!actividad) { setError("Indica el detalle de la actividad."); return; }
    setGenerando(true); setError("");
    try {
      const { crearPdfFicha } = await import("../organizacion/pdf-puesto");
      const pdf = crearPdfFicha("Equipos y herramientas", [
        { titulo: "REPORTE DE DEMOSTRACIÓN", campos: [["Advertencia", "No acredita habilitación ni aprobación documental."], ["Detalle de la actividad", actividad]] },
        ...elegidos.map(e => ({ titulo: e.valores.codigo, campos: resumenEquipo(e, registros, hoy).map((v, i): [string, string] => [columnasEquipo[i], v]) })),
      ], { titulo: "Consolidado de equipos", pie: "Gestión de contratistas | DEMOSTRACIÓN" });
      descargar(pdf.output("blob"), "aytana-demo-consolidado-equipos.pdf"); setVista(null);
    } catch { setError("No se pudo generar el PDF. Inténtalo nuevamente."); }
    finally { setGenerando(false); }
  }
  return <div className="nero-acciones"><button className="nero-boton nero-secundario" onClick={() => abrir("tabla")}>Consolidado de equipos/herramientas</button><button className="nero-boton nero-secundario" onClick={() => abrir("pdf")}>Consolidado PDF</button>
    {vista && <ModalRegistro tituloId={id} cerrar={() => { if (!generando) setVista(null); }}><h2 id={id}>{vista === "tabla" ? "Estado actual de equipos/herramientas" : "Consolidado PDF"}</h2>
      {vista === "tabla" ? <><p>Inspección es una adaptación funcional propuesta para AYTANA. La habilitación requiere verificación; no se concede automáticamente.</p><div className="overflow-x-auto"><table className="nero-tabla"><thead><tr>{columnasEquipo.map(c => <th className="min-w-40" key={c}>{c}</th>)}</tr></thead><tbody>{equipos.map(e => <tr key={e.id}>{resumenEquipo(e, registros, hoy).map((v, i) => <td className="whitespace-pre-wrap" key={i}>{v}</td>)}</tr>)}</tbody></table></div>{!equipos.length && <p>No hay equipos o herramientas registrados.</p>}<button className="nero-boton nero-secundario" onClick={() => setVista(null)}>Cerrar</button></> : <form className="space-y-4" onSubmit={generar}>
        <div className="nero-campo"><label htmlFor={id + "todos"}>Equipos/Herramientas</label><select id={id + "todos"} value={todos ? "todos" : "seleccion"} onChange={e => setTodos(e.target.value === "todos")}><option value="todos">Todos</option><option value="seleccion">Seleccionar</option></select></div>
        {!todos && <SelectorBuscable etiqueta="Equipos/Herramientas" nombre="equipos" multiple requerido opciones={equipos.map(e => ({ id: e.id, nombre: `${e.valores.codigo} · ${e.valores.descripcion}` }))} seleccion={seleccion} cambiar={setSeleccion} />}
        <div className="nero-campo"><label htmlFor={id + "actividad"}>Detalle de la actividad</label><textarea id={id + "actividad"} name="actividad" required maxLength={5000} /></div>{error && <p role="alert" className="nero-error">{error}</p>}
        <div className="nero-acciones"><button className="nero-boton" disabled={generando || !equipos.length}>{generando ? "Generando…" : "Descargar"}</button><button type="button" className="nero-boton nero-secundario" disabled={generando} onClick={() => setVista(null)}>Cancelar</button></div>
      </form>}
    </ModalRegistro>}
  </div>;
}
