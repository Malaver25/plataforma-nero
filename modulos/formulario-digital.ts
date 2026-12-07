import type { Valores, Registro } from "../contexto/modulos-demo";
export type Pregunta = { id: string; titulo: string; tipo: "texto" | "numero" | "fecha" | "opcion" | "casilla"; requerida: boolean; opciones: string; depende: string; respuesta: string };
export function leerDiseno(valores: Valores): Pregunta[] {
  try { if (valores.diseno) { const datos: Pregunta[] = JSON.parse(valores.diseno); if (Array.isArray(datos)) return datos; } } catch { /* Compatibilidad con propuestas anteriores. */ }
  return (valores.preguntas || valores.campos || "").split("\n").filter(Boolean).map((titulo, i) => ({ id: "campo-" + i, titulo, tipo: "texto", requerida: true, opciones: "", depende: "", respuesta: "" }));
}

export function procesoDisponible(r: Registro, hoy: string) {
  return r.clave === "infinity/procesos" && !r.archivado && r.estado === "Preparado" && (!r.valores.destino || r.valores.destino === "Personal interno") && !!hoy && (!r.valores.fechaInicio || r.valores.fechaInicio <= hoy) && (!r.valores.fechaFin || r.valores.fechaFin >= hoy);
}
export function validadorEtapa(solicitud: Registro, registros: Registro[]) {
  const campo = ({ "Pendiente de validación": "validador", "Segunda validación": "segundoValidador", "Tercera validación": "tercerValidador" } as Record<string, string>)[solicitud.estado];
  return campo ? registros.find(r => r.id === solicitud.valores.procesoDigital)?.valores[campo] || "" : "";
}
export function validarDiseno(valores: Valores) {
  let preguntas: Pregunta[];
  try {
    if (valores.diseno && !Array.isArray(JSON.parse(valores.diseno))) return "El diseño debe contener una lista de campos.";
    preguntas = leerDiseno(valores);
  } catch { return "Diseño inválido."; }
  const ids = new Set<string>();
  for (const p of preguntas) {
    if (!p || typeof p.id !== "string" || !p.id || ids.has(p.id) || typeof p.titulo !== "string" || !p.titulo.trim() || !["texto", "numero", "fecha", "opcion", "casilla"].includes(p.tipo)) return "Revisa los nombres, identificadores y tipos del formulario.";
    if (p.depende && !ids.has(p.depende)) return "Las condiciones deben referirse a un campo anterior.";
    if (p.tipo === "opcion" && (typeof p.opciones !== "string" || !p.opciones.split(";").some(o => o.trim()))) return "Define las opciones del campo.";
    ids.add(p.id);
  }
  if (valores.diseno) { try { JSON.parse(valores.diseno); } catch { return "Diseño inválido."; } }
}
export function validarRespuestas(proceso: Registro, contenido: string) {
  if (!contenido) return;
  try {
    const lista: { id?: string; pregunta: string; respuesta: string }[] = JSON.parse(contenido);
    if (!Array.isArray(lista)) return "Respuestas inválidas.";
    const visibles: string[] = [];
    const respuestas: Valores = {};
    const preguntas = leerDiseno(proceso.valores);
    for (const p of preguntas) {
      if (p.depende && (!visibles.includes(p.depende) || respuestas[p.depende] !== p.respuesta)) continue;
      visibles.push(p.id);
      const opciones = lista.filter(r => r && (r.id ? r.id === p.id : r.pregunta === p.titulo));
      if (opciones.length > 1) return "Hay respuestas repetidas.";
      const valor = opciones[0]?.respuesta || "";
      if (typeof valor !== "string" || (p.requerida && (!valor.trim() || (p.tipo === "casilla" && valor !== "sí")))) return "Completa el campo " + p.titulo + ".";
      if (valor && p.tipo === "numero" && !Number.isFinite(Number(valor))) return "Número inválido.";
      if (valor && p.tipo === "fecha" && (!/^\d{4}-\d{2}-\d{2}$/.test(valor) || !Number.isFinite(Date.parse(valor)) || new Date(valor).toISOString().slice(0, 10) !== valor)) return "Fecha inválida.";
      if (valor && p.tipo === "opcion" && !p.opciones.split(";").map(o => o.trim()).includes(valor)) return "Opción inválida.";
      if (valor && p.tipo === "casilla" && !["sí", "no"].includes(valor)) return "Casilla inválida.";
      respuestas[p.id] = valor;
    }
    if (lista.length !== visibles.length) return "Las respuestas no corresponden a los campos visibles.";
  } catch { return "Respuestas inválidas."; }
}
