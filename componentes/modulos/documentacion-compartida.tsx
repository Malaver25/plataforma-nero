"use client";

import { useId } from "react";
import { estadoVigencia, finVigencia, type VigenciaDocumental } from "@/modulos/vigencia-documental";
import { useFechaActual } from "./fecha-actual";

export function CamposVigencia({ inicio, meses, cambiar, opciones, finEditable = false, finGuardado, duracionFija = false, limitarFin = false }: { inicio: string; meses: string; cambiar: (valor: { inicio: string; meses: string; fin: string }) => void; opciones?: { id: string; nombre: string }[]; finEditable?: boolean; finGuardado?: string; duracionFija?: boolean; limitarFin?: boolean }) {
  const id = useId();
  const fin = finVigencia(inicio, Number(meses));
  const actualizar = (fecha: string, duracion: string) => cambiar({ inicio: fecha, meses: duracion, fin: finVigencia(fecha, Number(duracion)) });
  return <fieldset className="nero-form-grid"><legend className="font-semibold">Vigencia documental</legend>
    <div className="nero-campo"><label htmlFor={id + "inicio"}>Inicio de vigencia</label><input id={id + "inicio"} name="inicioVigencia" type="date" required value={inicio} onChange={e => actualizar(e.target.value, meses)} /></div>
    <div className="nero-campo"><label htmlFor={id + "meses"}>Vigencia (meses)</label>{opciones ? <select id={id + "meses"} value={meses} disabled={duracionFija} onChange={e => actualizar(inicio, e.target.value)}>{opciones.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select> : <input id={id + "meses"} name="duracionVigencia" type="number" min={1} max={1200} step={1} required value={meses} readOnly={duracionFija} onChange={e => actualizar(inicio, e.target.value)} />}</div>
    <div className="nero-campo"><label htmlFor={id + "fin"}>Último día de vigencia</label><input id={id + "fin"} name="finVigencia" type="date" required min={inicio} max={limitarFin ? fin : undefined} value={finEditable ? finGuardado ?? fin : fin} readOnly={!finEditable} onChange={e => cambiar({ inicio, meses, fin: e.target.value })} /><small>Meses naturales, ajustados al último día del mes. El día de fin está incluido.</small></div>
  </fieldset>;
}

export function IndicadoresDocumento({ evaluacion, inicio, fin }: { evaluacion: string; inicio: string; fin: string }) {
  const hoy = useFechaActual();
  const vigencia = estadoVigencia(inicio, fin, hoy);
  return <div className="flex flex-wrap gap-2"><span className="rounded-full bg-slate-100 px-3 py-1 text-sm">Evaluación: {evaluacion || "Sin evaluar"}</span><span className={"rounded-full px-3 py-1 text-sm " + (vigencia === "Vigente" ? "bg-green-100 text-green-900" : vigencia === "Vencida" || vigencia === "Fechas inválidas" ? "bg-red-100 text-red-900" : "bg-amber-100 text-amber-900")}>Vigencia: {vigencia}</span></div>;
}

export type FiltroDocumental = { busqueda: string; evaluacion: string; vigencia: VigenciaDocumental | ""; actividad?: string; desde?: string; hasta?: string };
const vigencias: VigenciaDocumental[] = ["Sin definir", "Fechas inválidas", "Futura", "Vigente", "Vencida"];
export function FiltrosDocumentales({ valor, evaluaciones, cambiar, trabajadores = false, fechasRegistro = false, mostrarBusqueda = true, opcionesVigencia, etiquetaBusqueda }: { valor: FiltroDocumental; evaluaciones: string[]; cambiar: (valor: FiltroDocumental) => void; trabajadores?: boolean; fechasRegistro?: boolean; mostrarBusqueda?: boolean; etiquetaBusqueda?: string; opcionesVigencia?: { id: VigenciaDocumental; nombre: string }[] }) {
  const id = useId();
  const opciones = opcionesVigencia || vigencias.map(id => ({ id, nombre: id }));
  return <div className="nero-form-grid">
    {mostrarBusqueda && <div className="nero-campo"><label htmlFor={id + "buscar"}>{etiquetaBusqueda || (trabajadores ? "Buscar por trabajador o documento" : "Buscar documento")}</label><input id={id + "buscar"} type="search" value={valor.busqueda} onChange={e => cambiar({ ...valor, busqueda: e.target.value })} /></div>}
    <div className="nero-campo"><label htmlFor={id + "evaluacion"}>Evaluación</label><select id={id + "evaluacion"} value={valor.evaluacion} onChange={e => cambiar({ ...valor, evaluacion: e.target.value })}><option value="">Todas</option>{[...new Set(evaluaciones)].filter(Boolean).map(v => <option key={v}>{v}</option>)}</select></div>
    <div className="nero-campo"><label htmlFor={id + "vigencia"}>Vigencia</label><select id={id + "vigencia"} value={valor.vigencia} onChange={e => cambiar({ ...valor, vigencia: opciones.find(v => v.id === e.target.value)?.id || "" })}><option value="">Todos</option>{opciones.map(v => <option key={v.id} value={v.id}>{v.nombre}</option>)}</select></div>
    {trabajadores && <><div className="nero-campo"><label htmlFor={id + "actividad"}>Mostrar trabajadores</label><select id={id + "actividad"} value={valor.actividad || ""} onChange={e => cambiar({ ...valor, actividad: e.target.value })}><option value="">Todos</option><option value="Activo">Solo activos</option><option value="Inactivo">Solo inactivos</option></select></div></>}
    {(trabajadores || fechasRegistro) && <>{["desde", "hasta"].map(c => <div className="nero-campo" key={c}><label htmlFor={id + c}>Fecha de registro {c}</label><input id={id + c} type="date" value={c === "desde" ? valor.desde || "" : valor.hasta || ""} onChange={e => cambiar({ ...valor, [c]: e.target.value })} /></div>)}</>}
  </div>;
}
