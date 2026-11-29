import { area, casilla, fecha, listado, opciones, referencia, texto, type Seccion } from "./definiciones";
import type { Registro } from "@/contexto/modulos-demo";

// Registros internos: usan el almacén demo existente, sin añadir rutas ni submenús.
const puestos = { ...referencia("puestos", "Puestos", "puestos"), multiple: true };
const catalogo = (id: string, titulo: string, campos: Seccion["campos"] = []) => listado(id, titulo, "registro", campos || [], [], ["Activo"]);
const analitica = [texto("tipo", "Tipo de consulta (definido por la empresa)", true), { ...referencia("personas", "Usuarios objetivo", "usuarios", true), multiple: true }, fecha("fecha", "Fecha", true), opciones("resultado", "Resultado local", ["Sin revisar", "Sin hallazgos", "Requiere revisión"], true), area("observaciones", "Observaciones de la revisión manual")];
export const registrosInternosPersonas: Seccion[] = [
  catalogo("tipos-planes", "Tipos de planes documentales"),
  catalogo("tipos-personal", "Tipos de Documentos de Personal"),
  catalogo("clasificaciones-personal", "Clasificaciones de documentos"),
  catalogo("documentos-solicitar", "Documentos Solicitar", [puestos, area("instrucciones", "Instrucciones")]),
  catalogo("documentos-facilitar", "Documentos Facilitar", [puestos, area("contenido", "Documento o indicaciones de entrega")]),
  catalogo("diligencias", "Diligencias Adicionales", [puestos, { ...area("pasos", "Pasos / comprobaciones (uno por línea)"), requerido: true }]),
  catalogo("cuestionarios-puestos", "Cuestionarios a Puestos", [puestos, area("descripcion", "Descripción")]),
  catalogo("preguntas-puestos", "Preguntas Cuestionarios", [referencia("cuestionario", "Cuestionario", "personas/cuestionarios-puestos", true), opciones("respuesta", "Tipo de respuesta", ["Texto", "Sí / No"], true), casilla("obligatoria", "Respuesta obligatoria")]),
  catalogo("campos-alta", "Campos Adicionales Alta", [opciones("formato", "Formato", ["Texto", "Correo", "Fecha"], true), casilla("obligatorio", "Campo obligatorio")]),
  listado("consultas-locales", "Consultas", "consulta", analitica, [], ["Activa", "Cerrada"]),
  listado("monitorizaciones-locales", "Monitorizaciones", "monitorización", [...analitica, opciones("frecuencia", "Frecuencia de revisión manual", ["Diaria", "Semanal", "Mensual"], true)], [], ["Activa", "Pausada", "Cerrada"]),
];
export const panelesCatalogo: Record<string, string> = {
  "Documentos Solicitar": "documentos-solicitar", "Documentos Facilitar": "documentos-facilitar",
  "Diligencias Adicionales": "diligencias", "Cuestionarios a Puestos": "cuestionarios-puestos",
  "Preguntas Cuestionarios": "preguntas-puestos", "Campos Adicionales Alta": "campos-alta",
  "Tipos de Documentos de Personal": "tipos-personal",
};
export const catalogosDocumento: Record<string, { campo: string; etiqueta: string }> = {
  "tipos-planes": { campo: "tipo", etiqueta: "Tipo" },
  "tipos-personal": { campo: "tipo", etiqueta: "Tipo" },
  "clasificaciones-personal": { campo: "clasificacionDocumento", etiqueta: "Clasificación Documento" },
};
export function fechaAltaDocumento(r: Registro) {
  return r.historial.find(e => e.accion === "Registro creado en demo")?.fecha.slice(0, 10) || "";
}
export function etiquetaCatalogo(r: Registro, campo: string, registros: Registro[]) {
  return registros.find(c => c.empresaId === r.empresaId && c.id === r.valores[campo + "Catalogo"])?.nombre || r.valores[campo] || "";
}
export type FiltrosDocumentos = { busqueda: string; tipo: string; clasificacion: string; fechaDesde: string; fechaHasta: string };
export function coincideDocumento(r: Registro, filtros: FiltrosDocumentos, registros: Registro[]) {
  const tipo = etiquetaCatalogo(r, "tipo", registros), clasificacion = etiquetaCatalogo(r, "clasificacionDocumento", registros);
  const alta = fechaAltaDocumento(r);
  return (!filtros.busqueda || [r.nombre, r.estado, tipo, clasificacion, ...Object.values(r.valores)].join(" ").toLocaleLowerCase().includes(filtros.busqueda.trim().toLocaleLowerCase())) &&
    (!filtros.tipo || tipo === filtros.tipo) && (!filtros.clasificacion || clasificacion === filtros.clasificacion) &&
    (!filtros.fechaDesde || (!!alta && alta >= filtros.fechaDesde)) && (!filtros.fechaHasta || (!!alta && alta <= filtros.fechaHasta));
}
