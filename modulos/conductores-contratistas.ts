import { listado, referencia, opciones, type Seccion } from "./definiciones";
import type { Registro } from "../contexto/modulos-demo";

export const claveConductor = "gosst-conductores/registro";
export const tiposLicencia = ["Maquinaria (equipos de línea amarilla)", "Vehículos livianos", "Camiones grúas", "Vehículos de materiales y/o residuos peligrosos"];
export const documentosConductor = ["licencia", "capacitacion-vial", "historial-manejo", "certificado-operador"];
export function licenciasDocumento(seccion: string) { return seccion === "certificado-operador" ? [tiposLicencia[0], tiposLicencia[2]] : tiposLicencia; }
export function seccionConductor(id: string, titulo: string): Seccion {
  return id === "registro"
    ? listado(id, titulo, "conductor", [referencia("trabajador", "Trabajador", "gosst-trabajadores/registro", true), { ...opciones("licencias", "Tipo de licencia", tiposLicencia, true), multiple: true }], [], ["Registrado"])
    : listado(id, titulo, "documento del conductor", [referencia("conductor", "Conductor", claveConductor, true), opciones("tipoLicencia", "Tipo de licencia", licenciasDocumento(id), true)], [], ["Pendiente de evaluación"]);
}
export function trabajadorConductor(conductor: Registro, registros: Registro[]) {
  return registros.find(r => r.empresaId === conductor.empresaId && r.clave === "gosst-trabajadores/registro" && r.id === conductor.valores.trabajador);
}
