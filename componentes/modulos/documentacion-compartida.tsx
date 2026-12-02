"use client";

import { useId } from "react";
import { estadoVigencia, finVigencia, type VigenciaDocumental } from "@/modulos/vigencia-documental";
import { useFechaActual } from "./fecha-actual";

export function CamposVigencia({ inicio, meses, cambiar }: { inicio: string; meses: string; cambiar: (valor: { inicio: string; meses: string; fin: string }) => void }) {
  const id = useId();
  const fin = finVigencia(inicio, Number(meses));
  const actualizar = (fecha: string, duracion: string) => cambiar({ inicio: fecha, meses: duracion, fin: finVigencia(fecha, Number(duracion)) });
  return <fieldset className="nero-form-grid"><legend className="font-semibold">Vigencia documental</legend>
    <div className="nero-campo"><label htmlFor={id + "inicio"}>Inicio de vigencia</label><input id={id + "inicio"} name="inicioVigencia" type="date" required value={inicio} onChange={e => actualizar(e.target.value, meses)} /></div>
    <div className="nero-campo"><label htmlFor={id + "meses"}>Duración (meses)</label><input id={id + "meses"} name="duracionVigencia" type="number" min={1} max={1200} step={1} required value={meses} onChange={e => actualizar(inicio, e.target.value)} /></div>
    <div className="nero-campo"><label htmlFor={id + "fin"}>Fin de vigencia</label><input id={id + "fin"} name="finVigencia" type="date" value={fin} readOnly /><small>Meses naturales, ajustados al último día del mes. El día de fin está incluido.</small></div>
  </fieldset>;
}

export function IndicadoresDocumento({ evaluacion, inicio, fin }: { evaluacion: string; inicio: string; fin: string }) {
  const hoy = useFechaActual();
  const vigencia = estadoVigencia(inicio, fin, hoy);
  return <div className="flex flex-wrap gap-2"><span className="rounded-full bg-slate-100 px-3 py-1 text-sm">Evaluación: {evaluacion || "Sin evaluar"}</span><span className={"rounded-full px-3 py-1 text-sm " + (vigencia === "Vigente" ? "bg-green-100 text-green-900" : vigencia === "Vencida" || vigencia === "Fechas inválidas" ? "bg-red-100 text-red-900" : "bg-amber-100 text-amber-900")}>Vigencia: {vigencia}</span></div>;
}

export type FiltroDocumental = { busqueda: string; evaluacion: string; vigencia: VigenciaDocumental | "" };
const vigencias: VigenciaDocumental[] = ["Sin definir", "Fechas inválidas", "Futura", "Vigente", "Vencida"];
export function FiltrosDocumentales({ valor, evaluaciones, cambiar }: { valor: FiltroDocumental; evaluaciones: string[]; cambiar: (valor: FiltroDocumental) => void }) {
  const id = useId();
  return <div className="nero-form-grid">
    <div className="nero-campo"><label htmlFor={id + "buscar"}>Buscar documento</label><input id={id + "buscar"} type="search" value={valor.busqueda} onChange={e => cambiar({ ...valor, busqueda: e.target.value })} /></div>
    <div className="nero-campo"><label htmlFor={id + "evaluacion"}>Evaluación</label><select id={id + "evaluacion"} value={valor.evaluacion} onChange={e => cambiar({ ...valor, evaluacion: e.target.value })}><option value="">Todas</option>{[...new Set(evaluaciones)].filter(Boolean).map(v => <option key={v}>{v}</option>)}</select></div>
    <div className="nero-campo"><label htmlFor={id + "vigencia"}>Vigencia</label><select id={id + "vigencia"} value={valor.vigencia} onChange={e => cambiar({ ...valor, vigencia: vigencias.find(v => v === e.target.value) || "" })}><option value="">Todas</option>{vigencias.map(v => <option key={v}>{v}</option>)}</select></div>
  </div>;
}
