import { area, fecha, listado, opciones, referencia, texto, type Seccion } from "./definiciones";
import type { Registro, Valores } from "../contexto/modulos-demo";
import type { Usuario } from "../datos-demo/usuarios";
import { estadoVigencia, fechaValida, finVigencia } from "./vigencia-documental";

export const claveTrabajador = "gosst-trabajadores/registro";
export const riesgosTrabajador = ["Trabajos en altura", "Trabajos en caliente", "Espacios confinados", "Trabajos eléctricos", "Izaje de cargas", "Montaje, armado y desmontaje de andamios", "Excavaciones y zanjas", "Operador de grúa", "MATPEL", "Rigger", "Ítem de rescatista", "Bloqueo de energías peligrosas"];
export const duracionesTrabajador = [{ id: "1", nombre: "1 mes" }, { id: "3", nombre: "3 meses" }, { id: "6", nombre: "6 meses" }, { id: "12", nombre: "1 año" }, { id: "24", nombre: "2 años" }, { id: "96", nombre: "8 años" }];
export const idsDocumentosTrabajador = ["hoja-vida", "sctr", "cargo-reglamento", "epp", "inducciones-sst", "capacitacion-alto-riesgo"];
export const ids = (valor = "") => [...new Set(valor.split("|").filter(Boolean))];
export function edadTrabajador(nacimiento: string, hoy: string) {
  if (!fechaValida(nacimiento) || !fechaValida(hoy) || nacimiento > hoy) return "";
  return String(Number(hoy.slice(0, 4)) - Number(nacimiento.slice(0, 4)) - (hoy.slice(5) < nacimiento.slice(5) ? 1 : 0));
}
export const camposTrabajador = [
  referencia("persona", "Vincular con Personas (opcional)", "usuarios"),
  opciones("tipoDocumento", "Tipo de documento", ["DNI", "Pasaporte", "Carné de extranjería", "Otros"], true), texto("numeroDocumento", "Número de documento", true),
  texto("nombre", "Nombre", true), texto("apellidos", "Apellidos", true),
  { ...referencia("proyectos", "Proyecto asignado", "gosst-proyectos/proyectos"), multiple: true },
  opciones("prevencionista", "¿Es prevencionista?", ["Sí", "No"], true),
  referencia("puesto", "Puesto de trabajo", "puestos", true), fecha("nacimiento", "Fecha de nacimiento", true),
  { ...opciones("altoRiesgo", "Trabajos de alto riesgo", riesgosTrabajador), multiple: true },
];
export function seccionTrabajador(id: string, titulo: string): Seccion | undefined {
  if (id === "registro") return listado(id, titulo, "trabajador", camposTrabajador, [], ["Activo", "Inactivo"]);
  if (!idsDocumentosTrabajador.includes(id)) return undefined;
  return listado(id, titulo, "documento del trabajador", [{ ...referencia("trabajadores", "Trabajadores", claveTrabajador, true), multiple: true }, area("detalle", "Detalle"), area("observaciones", "Observaciones")], [], ["Pendiente de evaluación"]);
}

export type TrabajadorVista = { id: string; nombre: string; estado: string; valores: Valores; registro?: Registro };
export function catalogoTrabajadores(registros: Registro[], usuarios: Usuario[], empresa: string): TrabajadorVista[] {
  const perfiles = registros.filter(r => r.empresaId === empresa && r.clave === claveTrabajador);
  return [...perfiles.map(r => ({ id: r.id, nombre: r.nombre, estado: r.estado, valores: r.valores, registro: r })),
    ...usuarios.filter(u => u.empresaId === empresa && !perfiles.some(r => r.valores.persona === u.id)).map(u => ({ id: u.id, nombre: u.nombre, estado: u.estado === "Activo" ? "Activo" : "Inactivo", valores: { persona: u.id, puesto: u.puestoId || "" } }))];
}

export function validarDocumentoTrabajador(seccion: string, valores: Valores, archivos: File[]) {
  if (!ids(valores.trabajadores).length) return "Selecciona al menos un trabajador.";
  if (["hoja-vida", "capacitacion-alto-riesgo"].includes(seccion) && ids(valores.trabajadores).length !== 1) return "Selecciona un único trabajador.";
  const evidencia = Number(valores.evidencias), auxiliar = Number(valores.auxiliares || 0), pago = Number(valores.pagos || 0);
  if (![evidencia, auxiliar, pago].every(n => Number.isInteger(n) && n >= 0) || evidencia < 1 || evidencia + auxiliar + pago !== archivos.length) return "Revisa los archivos de evidencia.";
  if (seccion === "sctr" && pago < 1) return "Adjunta el comprobante de pago.";
  if (seccion !== "sctr" && (auxiliar || pago)) return "Este documento solo admite evidencias.";
  if (seccion === "hoja-vida") return;
  if (!fechaValida(valores.inicioVigencia) || !fechaValida(valores.finVigencia) || valores.finVigencia < valores.inicioVigencia) return "Revisa las fechas de vigencia.";
  const meses = valores.meses;
  if (["cargo-reglamento", "epp"].includes(seccion)) {
    if (meses !== "12" || valores.finVigencia !== finVigencia(valores.inicioVigencia, 12)) return "La vigencia debe ser de un año, con fin calculado.";
  } else if (seccion === "capacitacion-alto-riesgo") {
    if (meses !== "1" || !valores.tipoCertificado?.trim()) return "Indica el tipo de certificado. Por ahora solo está confirmado el plazo inicial de un mes.";
  } else if (!duracionesTrabajador.some(d => d.id === meses)) return "Selecciona una vigencia válida.";
}

const documentosResumen = ["sctr", "epp", "cargo-reglamento", "inducciones-sst", "certificado-laboral", "habilitacion-medica", "seguro-vida", "identidad", "induccion-ssoma", "capacitaciones", "capacitacion-politica", "capacitacion-incidentes", "capacitacion-puesto", "capacitacion-iperc", "hoja-vida"];
export function resumenTrabajador(persona: TrabajadorVista, registros: Registro[], empresa: string, puesto: string, hoy: string): string[] {
  return [persona.estado === "Inactivo" ? "Inactivo — acceso no habilitado" : "No verificado", "Sin información", ids(persona.valores.altoRiesgo).join(", ") || "Sin asignar", persona.nombre, empresa, puesto, persona.valores.tipoDocumento || "Sin información", persona.valores.numeroDocumento || "Sin información", registros.some(r => r.empresaId === persona.registro?.empresaId && r.clave === "gosst-conductores/registro" && !r.archivado && r.valores.trabajador === persona.id) ? "Sí" : "No", persona.valores.prevencionista || "Sin información",
    ...documentosResumen.map(tipo => {
      const docs = registros.filter(r => !r.archivado && r.clave === "gosst-trabajadores/" + tipo && ids(r.valores.trabajadores).includes(persona.id));
      if (!docs.length) return idsDocumentosTrabajador.includes(tipo) ? "Sin documento" : "Pendiente de especificación";
      return docs.map(r => `${r.valores.codigo}: ${r.estado} · ${tipo === "hoja-vida" ? "Sin vigencia aplicable" : estadoVigencia(r.valores.inicioVigencia, r.valores.finVigencia, hoy)}${r.valores.observaciones ? " · " + r.valores.observaciones : ""}`).join("\n");
    }), "Sin información"];
}
