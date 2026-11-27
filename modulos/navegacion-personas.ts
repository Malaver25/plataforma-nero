type GrupoPersonas = {
  id: string;
  titulo: string;
  vistas?: { id: string; titulo: string }[];
};

// Los grupos organizan la navegación; cada vista conserva su ruta y sus datos.
export const gruposPersonas: GrupoPersonas[] = [
  { id: "puestos", titulo: "Puestos" },
  { id: "usuarios", titulo: "Usuarios y Personas" },
  { id: "documentacion", titulo: "Documentación Personas", vistas: [
    { id: "documentacion", titulo: "Documentación" },
    { id: "planes-documentales", titulo: "Planes documentales" },
  ] },
  { id: "mis-documentos", titulo: "Mis Documentos" },
  { id: "evaluaciones", titulo: "Evaluaciones Puntuales" },
  { id: "campus", titulo: "Campus Virtual", vistas: [
    { id: "campus", titulo: "Campus" },
    { id: "cursos", titulo: "Recursos del campus" },
    { id: "matriculas", titulo: "Matrículas y progreso" },
  ] },
  { id: "formacion", titulo: "Acciones Formativas", vistas: [
    { id: "formacion", titulo: "Acciones formativas" },
    { id: "asistencias", titulo: "Asistencia y formación" },
    { id: "seguimiento", titulo: "Calendario y seguimiento" },
  ] },
  { id: "analytics", titulo: "Analytics" },
  { id: "verificacion-accesos", titulo: "Verificación de Accesos" },
  { id: "log-accesos", titulo: "Log de Accesos" },
  { id: "mapa-permisos", titulo: "Mapa de Permisos" },
  { id: "configuracion", titulo: "Configuración", vistas: [
    { id: "configuracion", titulo: "Configuración de puestos" },
    { id: "accesos", titulo: "Historial de actividad de la demostración" },
  ] },
];

export function grupoPersonas(seccionId: string) {
  const id = seccionId === "configuracion-puestos" ? "configuracion" : seccionId;
  return gruposPersonas.find(grupo => grupo.id === id || grupo.vistas?.some(vista => vista.id === id));
}
