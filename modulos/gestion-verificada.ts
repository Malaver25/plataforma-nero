import type { Usuario } from "../datos-demo/usuarios";
import type { Puesto } from "../datos-demo/organizacion";
import type { Registro, Valores } from "../contexto/modulos-demo";
import { cerrado, fechasProgramadas } from "./flujos";

export const moduloVerificado = (clave: string) => ["auditorias", "infinity", "denuncias"].includes(clave.split("/")[0]);
export function puedeGestionar(clave: string, usuario: Usuario | undefined, puestos: Puesto[]) {
  const nivel = puestos.find(p => p.id === usuario?.puestoId && p.empresaId === usuario?.empresaId)?.permisos;
  return usuario?.rol === "Administrador" || (usuario?.rol === "Operador" && ["Edición", "Revisión", "Aprobación"].includes(nivel?.[clave] || nivel?.[clave.split("/")[0]] || ""));
}
export function validarFechasHoras(valores: Valores) {
  for (const campo of ["fechaInicio", "fechaFin", "fecha", "periodo"]) {
    const valor = valores[campo];
    if (valor && (!/^\d{4}-\d{2}-\d{2}$/.test(valor) || !Number.isFinite(Date.parse(valor)) || new Date(valor).toISOString().slice(0, 10) !== valor)) return "Revisa la fecha de " + campo + ".";
  }
  for (const campo of ["horaInicio", "horaFin"]) if (valores[campo] && !/^([01]\d|2[0-3]):[0-5]\d$/.test(valores[campo])) return "Escribe un horario válido HH:MM.";
  if (valores.horaInicio && valores.horaFin && valores.horaFin <= valores.horaInicio && (!valores.fechaFin || valores.fechaInicio === valores.fechaFin)) return "La hora final debe ser posterior a la inicial.";
}
export function programacionAuditorias(registros: Registro[], anio: number) {
  return registros.filter(r => r.clave === "auditorias/planificacion" && !r.archivado).flatMap(auditoria =>
    fechasProgramadas(auditoria.valores.fechaInicio || auditoria.valores.fechaFin, auditoria.valores.fechaFin, auditoria.valores.frecuencia, `${anio}-12-31`)
      .filter(fecha => fecha.startsWith(String(anio) + "-")).map(fecha => ({ auditoria, fecha,
        realizada: registros.some(r => r.clave === "auditorias/resultados" && !r.archivado && r.valores.auditoria === auditoria.id && r.valores.periodo === fecha && r.estado === "Aprobado") || ((!auditoria.valores.frecuencia || auditoria.valores.frecuencia === "Única") && cerrado(auditoria.estado)),
      })));
}
export function avisoAuditoria(fecha: string, realizada: boolean, hoy: string, ajustes: Valores) {
  if (realizada) return "Realizada";
  if (!hoy || ajustes.alertas !== "si") return "Programada";
  const dias = (Date.parse(fecha) - Date.parse(hoy)) / 86400000;
  return dias < 0 ? "Vencida" : dias <= Number(ajustes.diasAviso || 0) ? "Próxima" : "Programada";
}

export function resumenDenuncias(registros: Registro[], filtro: Valores = {}) {
  const datos = registros.filter(r => r.clave.startsWith("denuncias/") && !r.archivado && (!filtro.clave || r.clave === filtro.clave) && (!filtro.estado || r.estado === filtro.estado) && (!filtro.busqueda || (r.nombre + " " + (r.valores.hechos || "")).toLocaleLowerCase().includes(filtro.busqueda.toLocaleLowerCase())));
  return { datos, estados: [...new Set(datos.map(r => r.estado))].map(estado => ({ estado, cantidad: datos.filter(r => r.estado === estado).length })) };
}
