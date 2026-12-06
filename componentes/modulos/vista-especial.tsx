"use client";

import { Calendario, SeguimientoAuditorias } from "./seguimiento";
import { Biblioteca } from "./documentos";
import MatrizRiesgos from "./riesgos";
import { CompletarFormulario } from "./formularios-dinamicos";
import { Bandeja, CanalDenuncias, PortalTerceros } from "./portales";
import { CuentaDemo, Formacion } from "./ayuda-formacion";
import { AnalyticsPersonas, CampusPersonas, type EditorCampus } from "./personas-analytics-campus";
import { LogPersonas, VerificacionPersonas } from "./personas-accesos";

export default function VistaEspecial({ modulo, seccion, formularioCampus }: { modulo: string; seccion: string; formularioCampus?: EditorCampus }) {
  if (modulo === "auditorias" && seccion === "seguimiento") return <SeguimientoAuditorias />;
  if (seccion === "seguimiento") return <Calendario modulo={modulo} />;
  if (modulo === "personas" && seccion === "campus") return <CampusPersonas formulario={formularioCampus} />;
  if (modulo === "personas" && seccion === "analytics") return <AnalyticsPersonas />;
  if (modulo === "personas" && seccion === "verificacion-accesos") return <VerificacionPersonas />;
  if (modulo === "personas" && seccion === "log-accesos") return <LogPersonas />;
  if (modulo === "ayuda") return seccion === "contrasena" ? <CuentaDemo /> : <Formacion />;
  if (modulo === "documentos") return <Biblioteca />;
  if (modulo === "riesgos") return <MatrizRiesgos />;
  if (modulo === "denuncias") return <CanalDenuncias />;
  if (modulo === "infinity") return <CompletarFormulario proceso />;
  if (modulo === "comunicaciones") return seccion === "bandeja" ? <Bandeja /> : <CompletarFormulario />;
  if (modulo === "proveedores" || modulo === "clientes") return <PortalTerceros modulo={modulo} />;
  return <p>Vista no disponible.</p>;
}
