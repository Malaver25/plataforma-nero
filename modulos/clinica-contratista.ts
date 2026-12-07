import { listado, texto } from "./definiciones";
import type { Registro } from "../contexto/modulos-demo";
import { estadoVigencia } from "./vigencia-documental";

export const claveClinica = "gosst-documentos/clinica";
export const seccionClinica = listado("clinica", "Clínica (Certificación DIGESA)", "certificado DIGESA", [texto("razonSocial", "Razón social de la clínica", true)], [], ["Pendiente de evaluación"]);
export type FiltroClinica = { evaluacion: string; vigencia: string; desde?: string; hasta?: string };
export function enIntervaloClinica(registro: Registro, filtro: FiltroClinica) {
  const fecha = registro.valores.fechaRegistro?.slice(0, 10) || "";
  return (!filtro.desde || fecha >= filtro.desde) && (!filtro.hasta || fecha <= filtro.hasta);
}
export function filtrarClinicas(registros: Registro[], filtro: FiltroClinica, hoy: string) {
  const propios = registros.filter(r => r.clave === claveClinica && !r.archivado);
  return {
    registros: propios.filter(r => enIntervaloClinica(r, filtro) && (!filtro.evaluacion || r.estado === filtro.evaluacion) && (!filtro.vigencia || estadoVigencia(r.valores.inicioVigencia, r.valores.finVigencia, hoy) === filtro.vigencia)),
    fueraIntervalo: propios.filter(r => !enIntervaloClinica(r, filtro) && ["Vigente", "Futura"].includes(estadoVigencia(r.valores.inicioVigencia, r.valores.finVigencia, hoy))).length,
    total: propios.length,
  };
}  