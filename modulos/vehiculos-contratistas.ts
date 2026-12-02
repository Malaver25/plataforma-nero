import { listado, texto, area, numero, opciones, referencia, type Seccion } from "./definiciones";
import type { Registro } from "../contexto/modulos-demo";
import { estadoVigencia } from "./vigencia-documental";
export const claveVehiculo = "gosst-vehiculos/registro";
export const tiposVehiculo = ["Camión cisterna", "Maquinaria (equipos de línea amarilla)", "Vehículos livianos", "Camiones grúas", "Vehículos de materiales y/o residuos peligrosos", "Remolque", "Vehículos pesados (tracto)"];
export const mesesVehiculo = (seccion: string) => seccion === "operatividad" ? "6" : "12";
export const placaNormalizada = (placa: string) => placa.trim().toLocaleUpperCase().replace(/[\s-]/g, "");
export const camposVehiculo = [texto("placa", "Placa", true), opciones("tipo", "Tipo", tiposVehiculo, true), texto("marca", "Marca", true), { ...numero("anio", "Año de fabricación", 1, 9999), requerido: true }, area("detalle", "Detalle"), referencia("proyecto", "Proyecto asignado", "gosst-proyectos/proyectos", true)];
export function seccionVehiculo(id: string, titulo: string): Seccion {
  if (id === "registro") return listado(id, titulo, "vehículo o maquinaria", camposVehiculo, [], ["Registrado"]);
  if (id === "poliza-trec") return { id, titulo, modo: "lectura", descripcion: "Formulario pendiente de confirmación." };
  return listado(id, titulo, "documento del vehículo", [referencia("vehiculo", "Vehículo/Maquinaria", claveVehiculo, true)], [], ["Pendiente de evaluación"]);
}
export function filtrarVehiculos(registros: Registro[], seccion: string, filtro: { busqueda: string; evaluacion: string; vigencia: string; desde?: string; hasta?: string }, hoy: string) {
  return registros.filter(r => r.clave === "gosst-vehiculos/" + seccion && !r.archivado).filter(r => {
    const vehiculo = seccion === "registro" ? r : registros.find(v => v.id === r.valores.vehiculo && v.clave === claveVehiculo && v.empresaId === r.empresaId);
    return placaNormalizada(vehiculo?.valores.placa || "").includes(placaNormalizada(filtro.busqueda)) && (seccion === "registro" || ((!filtro.evaluacion || filtro.evaluacion === r.estado) && (!filtro.vigencia || estadoVigencia(r.valores.inicioVigencia, r.valores.finVigencia, hoy) === filtro.vigencia) && (!filtro.desde || (r.valores.fechaRegistro || "").slice(0, 10) >= filtro.desde) && (!filtro.hasta || (r.valores.fechaRegistro || "").slice(0, 10) <= filtro.hasta)));
  });
}
