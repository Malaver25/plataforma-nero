import { listado, texto, area, numero, opciones, referencia } from "./definiciones";
import type { Registro } from "../contexto/modulos-demo";
import { estadoVigencia } from "./vigencia-documental";

// Se conserva /inicio, la ruta de entrada existente, ahora con el registro funcional.
export const claveEquipo = "gosst-equipos/inicio";
export const codigoEquipo = (codigo: string) => codigo.trim().toLocaleUpperCase().replace(/\s+/g, "");
export const camposEquipo = [texto("codigo", "Código", true), opciones("tipo", "Tipo", ["Equipo", "Herramienta"], true), { ...area("descripcion", "Descripción"), requerido: true }, { ...numero("anio", "Año de fabricación", 1, 9999), requerido: true }, referencia("proyecto", "Proyecto asignado", "gosst-proyectos/proyectos", true)];
export const seccionesEquipos = [
  listado("inicio", "Equipos/Herramientas", "equipo o herramienta", camposEquipo, [], ["Registrado"]),
  ...[["operatividad", "Certificado de operatividad"], ["inspeccion", "Inspección"]].map(([id, titulo]) => listado(id, titulo, "documento del equipo", [referencia("equipo", "Equipo/Herramienta", claveEquipo, true)], [], ["Pendiente de evaluación"])),
];
export const columnasEquipo = ["¿Habilitado?", "Código", "Tipo", "Descripción", "Año de fabricación", "Proyecto asignado", "Certificado de operatividad", "Inspección"];
export function resumenEquipo(equipo: Registro, registros: Registro[], hoy: string) {
  const estado = (seccion: string) => {
    const documentos = registros.filter(r => r.empresaId === equipo.empresaId && r.clave === "gosst-equipos/" + seccion && r.valores.equipo === equipo.id && !r.archivado);
    return documentos.length ? documentos.map(r => `${r.valores.codigo}: ${r.estado} / ${estadoVigencia(r.valores.inicioVigencia, r.valores.finVigencia, hoy)}${r.valores.observaciones ? " / " + r.valores.observaciones : ""}`).join("\n") : "Sin documento";
  };
  return ["No habilitado: verificación pendiente", equipo.valores.codigo, equipo.valores.tipo, equipo.valores.descripcion, equipo.valores.anio, registros.find(r => r.id === equipo.valores.proyecto && r.empresaId === equipo.empresaId)?.nombre || "Sin proyecto", estado("operatividad"), estado("inspeccion")];
}
