import { gestionInterna } from "./gestion-interna";
import { operaciones } from "./operaciones";
import { ampliarModulos } from "./ampliaciones";
import type { Modulo, Seccion } from "./definiciones";
import { gruposPersonas } from "./navegacion-personas";
import { gruposOrganizacion } from "./navegacion-organizacion";
import { registrosInternosPersonas } from "./personas-pendientes";
export type { Campo, Seccion, Modulo } from "./definiciones";

export const modulos = ampliarModulos([...gestionInterna, ...operaciones]).map((modulo) => {
  const configuracion: Seccion = modulo.secciones.find(s => s.id === "configuracion") || {
    id: "configuracion", titulo: "Configuración", modo: "informacion",
    descripcion: "Preferencias y ajustes de este módulo.",
    contenido: configuracionesEspecializadas(modulo).length ? [] : [{
      titulo: "Configuración pendiente",
      texto: "Este módulo todavía no dispone de ajustes propios. Aquí se incorporarán cuando estén definidos.",
    }],
  };
  return { ...modulo, secciones: [...modulo.secciones.filter(s => s.id !== "configuracion"), configuracion] };
});
export function configuracionesEspecializadas(modulo: Modulo) {
  return modulo.secciones.filter(s => s.modo === "configuracion" && s.id !== "configuracion" && !(modulo.id === "organizacion" && s.id === "personalizacion"));
}
export function seccionesPrincipales(modulo: Modulo) {
  if (modulo.id === "organizacion") return gruposOrganizacion.map(grupo => ({
    ...modulo.secciones.find(seccion => seccion.id === grupo.id)!, titulo: grupo.titulo,
  }));
  if (modulo.id === "personas") return gruposPersonas.map(grupo => ({
    ...modulo.secciones.find(seccion => seccion.id === grupo.id)!, titulo: grupo.titulo,
  }));
  return modulo.secciones.filter(s => s.modo !== "configuracion" || s.id === "configuracion");
}
export function rutaSeccion(modulo: string, seccion: string) {
  return "/gestion/" + modulo + (seccion ? "/" + seccion : "");
}
export function buscarSeccion(clave: string) {
  const [moduloId, seccionId] = clave.split("/");
  return modulos.find((modulo) => modulo.id === moduloId)?.secciones.find((seccion) => seccion.id === seccionId)
    || (moduloId === "personas" ? registrosInternosPersonas.find(s => s.id === seccionId) : undefined);
}
