import type { ReactNode } from "react";
import type { Campo } from "@/modulos/definiciones";

type Valores = Record<string, string>;
export function CamposRegistro({ campos, valores, cambiar, opcionesCampo, sinOpciones, errores }: {
  campos: Campo[]; valores: Valores; cambiar: (id: string, valor: string) => void;
  opcionesCampo: (campo: Campo, valores: Valores) => { id: string; nombre: string }[];
  sinOpciones: (referencia: string) => ReactNode;
  errores?: Record<string, string>;
}) {
  return <div className="nero-form-grid">{campos.map((campo) => {
    const id = "campo-" + campo.id;
    const valor = valores[campo.id] || "";
    const opciones = opcionesCampo(campo, valores);
    const error = errores?.[campo.id];
    const accesibilidad = error ? { "aria-invalid": true, "aria-describedby": id + "-error" } : {};
    const seleccion = campo.tipo === "seleccion" || !!campo.referencia;
    return <div className={"nero-campo" + (campo.tipo === "area" ? " nero-ancho-completo" : "")} key={campo.id}>
      {campo.tipo === "casilla" ? <label className="nero-casilla"><input {...accesibilidad} id={id} name={campo.id} type="checkbox" checked={valor === "si"} onChange={(event) => cambiar(campo.id, event.target.checked ? "si" : "no")} />{campo.etiqueta}</label> : <>
        <label htmlFor={id}>{campo.etiqueta}{campo.requerido ? " *" : ""}</label>
        {seleccion ? <select {...accesibilidad} id={id} name={campo.id} required={campo.requerido} multiple={campo.multiple} value={campo.multiple ? valor.split("|").filter(Boolean) : valor} onChange={(event) => cambiar(campo.id, campo.multiple ? Array.from(event.target.selectedOptions).map(o => o.value).filter(Boolean).join("|") : event.target.value)}>
          <option value="">Seleccionar</option>{opciones.map((opcion) => <option key={opcion.id} value={opcion.id}>{opcion.nombre}</option>)}
        </select> : campo.tipo === "area" ? <textarea {...accesibilidad} id={id} name={campo.id} value={valor} rows={4} required={campo.requerido} maxLength={5000} onChange={(event) => cambiar(campo.id, event.target.value)} /> :
          <input {...accesibilidad} id={id} name={campo.id} type={campo.tipo === "numero" ? "number" : campo.tipo === "fecha" ? "date" : campo.tipo === "email" ? "email" : "text"} value={valor} required={campo.requerido} min={campo.minimo} max={campo.maximo} step={campo.tipo === "numero" ? "any" : undefined} maxLength={5000} onInput={(event) => cambiar(campo.id, event.currentTarget.value)} onChange={(event) => cambiar(campo.id, event.target.value)} />}
        {campo.referencia && !opciones.length && <small>{sinOpciones(campo.referencia)}</small>}
      </>}
      {error && <small className="text-red-700" role="alert" id={id + "-error"}>{error}</small>}
    </div>;
  })}</div>;
}
