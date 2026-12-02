import { seccionesProyectosContratistas } from "./proyectos-contratistas";
import { seccionTrabajador } from "./trabajadores-contratistas";
import { seccionClinica } from "./clinica-contratista";
import { seccionConductor } from "./conductores-contratistas";
import { seccionVehiculo } from "./vehiculos-contratistas";
import { seccionesEquipos } from "./equipos-contratistas";
import { informacion, type Modulo } from "./definiciones";

const pendiente = (id: string, titulo: string) => informacion(id, titulo, [{
  titulo: "Implementación pendiente",
  texto: "Este apartado de Gestión de contratistas dispone únicamente de navegación. Sus formularios, registros y operaciones se incorporarán en una fase posterior.",
}]);

export const capacitacionesGosst = {
  id: "capacitaciones", titulo: "Registros de capacitación", vistas: [
    { id: "capacitaciones", titulo: "Procedimiento de trabajo" },
    { id: "capacitacion-politica", titulo: "Difusión de política de seguridad del cliente" },
    { id: "capacitacion-incidentes", titulo: "Reporte de accidentes e incidentes" },
    { id: "capacitacion-puesto", titulo: "Capacitación por puesto de trabajo" },
    { id: "capacitacion-iperc", titulo: "Capacitación de IPERC de la contratista" },
  ],
};

export function grupoGosst(modulo: string, seccion: string) {
  return modulo === "gosst-trabajadores" && capacitacionesGosst.vistas.some(v => v.id === seccion)
    ? capacitacionesGosst : undefined;
}

function modulo(id: string, titulo: string, apartados: [string, string][]): Modulo {
  return {
    id: "gosst-" + id, titulo, descripcion: "Gestión de contratistas. Estructura de navegación en demostración.",
    secciones: apartados.map(([clave, nombre]) => (id === "trabajadores" ? seccionTrabajador(clave, nombre) : id === "conductores" ? seccionConductor(clave, nombre) : id === "vehiculos" ? seccionVehiculo(clave, nombre) : undefined) || pendiente(clave, nombre)),
  };
}

export const modulosGosst: Modulo[] = [
  modulo("indicadores", "Indicadores de contratistas", [
    ["indicadores", "Indicadores de la contratista"],
    ["consolidados", "Consolidados generales"],
    ["documentos-pendientes", "Documentos por completar"],
    ["verificacion-acceso", "Verificación de acceso de trabajadores y vehículos"],
  ]),
  { ...modulo("proyectos", "Proyectos de contratistas", []), secciones: seccionesProyectosContratistas },
  modulo("trabajadores", "Trabajadores", [
    ["registro", "Registro de trabajadores"], ["hoja-vida", "Hoja de vida"], ["sctr", "SCTR"],
    ["cargo-reglamento", "Cargo reglamento del cliente"], ["epp", "Equipos de protección personal"],
    ["inducciones-sst", "Inducciones SST de la contratista"],
    ["capacitacion-alto-riesgo", "Certificado de capacitación para trabajo de alto riesgo"],
    ["prevencionista", "Prevencionista"], ["certificado-laboral", "Certificado único laboral"],
    ["habilitacion-medica", "Habilitación médica por clínica"], ["seguro-vida", "Seguro vida ley"],
    ["identidad", "Documento de identidad"], ["induccion-ssoma", "Inducción SSOMA del cliente"],
    ...capacitacionesGosst.vistas.map(v => [v.id, v.titulo] as [string, string]),
  ]),
  { ...modulo("documentos", "Documentos generales", []), secciones: [seccionClinica] },
  modulo("conductores", "Conductores", [
    ["registro", "Registro de conductores"], ["licencia", "Licencia de conducir"],
    ["capacitacion-vial", "Certificado de capacitación en normas de tránsito y manejo defensivo"],
    ["historial-manejo", "Historial de manejo o récord del conductor"],
    ["certificado-operador", "Certificado de operador de maquinaria"],
  ]),
  modulo("vehiculos", "Vehículos y maquinarias", [
    ["registro", "Registro de vehículos y maquinarias"], ["inspeccion-tecnica", "Inspección técnica"],
    ["poliza-todo-riesgo", "Póliza contra todo riesgo"], ["soat", "SOAT"],
    ["propiedad", "Tarjeta o constancia de propiedad"], ["operatividad", "Certificado de operatividad"],
    ["programa-mantenimiento", "Programa de mantenimiento preventivo"],
    ["certificado-mantenimiento", "Certificado de mantenimiento preventivo"],
    ["permiso-transporte", "Permiso especial para transporte de mercancía"], ["poliza-trec", "Póliza TREC"],
    ["circulacion-mtc", "Tarjeta de circulación MTC"],
  ]),
  { ...modulo("equipos", "Equipos y herramientas", []), secciones: seccionesEquipos },
  ...[["comunicacion", "Comunicación con el cliente"]].map(([id, titulo]) => ({
    ...modulo(id, titulo, []),
    secciones: [informacion("inicio", "Vista inicial informativa", [{ titulo: "Levantamiento funcional pendiente", texto: "Los apartados y funcionalidades de este módulo todavía están pendientes de definición. Esta fase incorpora únicamente su acceso y navegación." }])],
  })),
];
