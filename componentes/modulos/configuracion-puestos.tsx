"use client";

import { useState } from "react";
import { useDemo } from "@/contexto/demostracion";
import { useModulosDemo, type Valores } from "@/contexto/modulos-demo";
import { apartadosConfiguracionPuestos, claveConfiguracionPuestos, escalasRiesgoPuesto, nivelesRiesgoPuesto } from "@/modulos/configuracion-puestos";

export default function ConfiguracionPuestos() {
  const { empresaActual } = useDemo();
  return <PanelConfiguracionPuestos key={empresaActual} />;
}

function PanelConfiguracionPuestos() {
  const [activo, setActivo] = useState<string | null>(null);
  return <section className="nero-tarjeta" aria-labelledby="configuracion-puestos-titulo">
    <h2 id="configuracion-puestos-titulo">Configuración Puestos</h2>
    <nav className="my-5 flex flex-wrap gap-2" aria-label="Apartados de Configuración Puestos">
      {apartadosConfiguracionPuestos.map(apartado => <button key={apartado} type="button" aria-pressed={activo === apartado} aria-controls="configuracion-puestos-contenido" className={`rounded-md border px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 ${activo === apartado ? "border-slate-900 bg-nero-amarillo text-nero-azul" : "border-slate-300 bg-white text-nero-azul hover:bg-slate-100"}`} onClick={() => setActivo(apartado)}>{apartado}</button>)}
    </nav>
    <div id="configuracion-puestos-contenido">
      {!activo ? <p>Seleccione una opción</p> : activo === "Niveles Riesgo" ? <NivelesRiesgo /> : <section aria-label={activo}><h3>{activo}</h3><p className="nero-texto-secundario">El formulario de este apartado queda pendiente de definición. La referencia disponible muestra su nombre, pero no detalla sus campos ni su funcionamiento.</p></section>}
    </div>
    <details className="mt-6 border-t border-slate-200 pt-4">
      <summary className="cursor-pointer font-semibold">Preferencias existentes de AYTANA</summary>
      <p className="nero-texto-secundario">Estas preferencias de demostración se conservan; no sustituyen los formularios pendientes de SOFIDYA.</p>
      <PreferenciasPuestos />
    </details>
  </section>;
}

function NivelesRiesgo() {
  const { empresaActual } = useDemo();
  const { configuraciones, configurar } = useModulosDemo();
  const guardados = configuraciones[empresaActual + ":" + claveConfiguracionPuestos] || {};
  const [seleccion, setSeleccion] = useState<3 | 5 | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const niveles = seleccion ?? nivelesRiesgoPuesto(guardados);
  return <form onSubmit={event => {
    event.preventDefault();
    const problema = configurar(claveConfiguracionPuestos, { ...guardados, nivelesRiesgo: String(niveles) });
    setError(problema || "");
    setMensaje(problema ? "" : `Se guardó la escala de ${niveles} niveles para esta empresa en la demostración.`);
    if (!problema) setSeleccion(null);
  }}>
    <h3 className="text-lg font-semibold">Número de Niveles de Riesgo</h3>
    <p>Determina el número de niveles de riesgo:</p>
    <div className="my-4 grid grid-cols-1 gap-4 sm:grid-cols-2">{([3, 5] as const).map(cantidad => <section className="rounded-lg border border-slate-300 p-4" key={cantidad} aria-label={cantidad + " Niveles"}><h4 className="font-semibold">{cantidad} Niveles:</h4><ul className="mt-2 space-y-1">{escalasRiesgoPuesto[cantidad].map(nivel => <li key={nivel}>{nivel}</li>)}</ul></section>)}</div>
    {guardados.riesgoPuesto === "Sin clasificación" && !guardados.nivelesRiesgo && <p className="nero-demo">La preferencia anterior «Sin clasificación» se conserva hasta guardar una escala. Los puestos sin clasificación mantienen la opción «Sin evaluar».</p>}
    <fieldset className="nero-opciones"><legend>Escala de riesgo</legend>{([3, 5] as const).map(cantidad => <label key={cantidad}><input type="radio" name="niveles-riesgo" value={cantidad} checked={niveles === cantidad} onChange={() => { setSeleccion(cantidad); setMensaje(""); setError(""); }} />{cantidad} Niveles</label>)}</fieldset>
    <button type="submit" className="nero-boton mt-4">Guardar Niveles</button>
    {error && <p className="nero-error" role="alert">{error}</p>}{mensaje && <p className="nero-exito" role="status">{mensaje}</p>}
  </form>;
}

function PreferenciasPuestos() {
  const { empresaActual } = useDemo();
  const { configuraciones, configurar } = useModulosDemo();
  const guardados = configuraciones[empresaActual + ":" + claveConfiguracionPuestos] || {};
  const [borrador, setBorrador] = useState<Valores | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const valores = borrador ?? { revision: guardados.revision || "no", documentacion: guardados.documentacion || "no" };
  return <form onSubmit={event => {
    event.preventDefault();
    const problema = configurar(claveConfiguracionPuestos, { ...guardados, ...valores });
    setError(problema || ""); setMensaje(problema ? "" : "Preferencias guardadas en la demostración.");
    if (!problema) setBorrador(null);
  }}>
    {[["revision", "Proponer revisión de puestos"], ["documentacion", "Proponer documentación del puesto"]].map(([id, etiqueta]) => <label className="my-3 flex items-start gap-2" key={id}><input className="mt-1 shrink-0" type="checkbox" checked={valores[id] === "si"} onChange={event => { setBorrador({ ...valores, [id]: event.target.checked ? "si" : "no" }); setMensaje(""); setError(""); }} /><span>{etiqueta}</span></label>)}
    <div className="nero-acciones"><button className="nero-boton" type="submit">Guardar preferencias</button><button className="nero-boton nero-secundario" type="button" onClick={() => { setBorrador(null); setError(""); setMensaje("Se descartaron los cambios sin guardar."); }}>Descartar cambios</button></div>
    {error && <p className="nero-error" role="alert">{error}</p>}{mensaje && <p className="nero-exito" role="status">{mensaje}</p>}
  </form>;
}
