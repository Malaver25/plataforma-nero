import { listado, texto, fecha, area, referencia, type Seccion } from "./definiciones";

export const seccionesProyectosContratistas: Seccion[] = [
  listado("proyectos", "Proyectos en curso", "proyecto de contratistas", [texto("codigo", "Código", true), texto("contratista", "Contratista asignada", true), fecha("fechaInicio", "Fecha de inicio", true), fecha("fechaFin", "Fecha de fin", true), area("descripcion", "Descripción"), texto("responsableSst", "Responsable SST"), texto("telefonoSst", "Teléfono"), { id: "correoSst", etiqueta: "Correo", tipo: "email" }, { ...referencia("trabajadores", "Trabajadores asignados", "trabajadores-compatibles"), multiple: true }], [], ["En curso", "Finalizado"]),
  { id: "trabajadores", titulo: "Trabajadores asignados", modo: "especial" },
  ...[["iperc", "Matriz de riesgos (IPERC)"], ["plan-emergencia", "Plan de emergencia"], ["pets", "Procedimiento escrito de trabajo seguro (PETS)"]].map(([id, titulo]) => listado(id, titulo, "documento del proyecto", [referencia("proyecto", "Proyecto", "gosst-proyectos/proyectos", true), texto("codigo", "Código", true), area("observacion", "Observación del contratista")], [], ["Pendiente de evaluación"])),
];

export const columnasResumen = ["Habilitado", "Fotocheck", "Trabajos de alto riesgo asignados", "Trabajador", "Empresa", "Puesto de trabajo", "Tipo de documento", "Número de documento", "¿Es conductor?", "¿Es prevencionista?", "SCTR", "EPP", "Cargo reglamento", "Inducciones SST de la contratista", "Certificado único laboral", "Habilitación médica por clínica", "Seguro vida ley", "Documento de identidad", "Inducción SSOMA del cliente", "Registro de capacitación en procedimiento de trabajo", "Registro de difusión de política de seguridad del cliente", "Capacitación en reporte de accidentes e incidentes (flujograma)", "Registro de capacitación por puesto de trabajo", "Registro de capacitación de IPERC de la contratista", "Hoja de vida", "¿Sin sanciones en curso?"];

export function celdaCsv(valor: string) { return '"' + (/^[=+@\-\t\r]/.test(valor) ? "'" + valor : valor).replaceAll('"', '""') + '"'; }
