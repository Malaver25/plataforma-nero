// Agrupación visual: las vistas mantienen sus rutas, formularios y almacenes.
export const gruposOrganizacion = [
  { id: "normas", titulo: "Normas y objetivos" },
  { id: "", titulo: "Estructura de organización", vistas: [
    { id: "", titulo: "Organizaciones" },
    { id: "sedes", titulo: "Sedes" },
    { id: "procesos", titulo: "Procesos y departamentos" },
  ] },
  { id: "personalizacion", titulo: "Personalización de interfaz" },
  { id: "configuracion", titulo: "Configuración" },
];

export const vistasProcesosDepartamentos = [
  { id: "procesos", titulo: "Procesos" },
  { id: "departamentos", titulo: "Departamentos" },
  { id: "activos", titulo: "Activos" },
];

export function grupoOrganizacion(id: string) {
  return gruposOrganizacion.find(grupo => grupo.id === id || grupo.vistas?.some(v => v.id === id)
    || (grupo.id === "" && vistasProcesosDepartamentos.some(v => v.id === id)));
}

export function vistaOrganizacion(id: string) {
  return vistasProcesosDepartamentos.some(v => v.id === id) ? "procesos" : id;
}
