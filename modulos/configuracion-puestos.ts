export const claveConfiguracionPuestos = "personas/configuracion-puestos";
export const escalasRiesgoPuesto: Record<3 | 5, string[]> = {
  3: ["Alto", "Medio", "Bajo"],
  5: ["Extremo", "Alto", "Moderado", "Bajo", "Muy Bajo"],
};
export const riesgosPuestoAdmitidos = [...new Set(["Sin evaluar", ...escalasRiesgoPuesto[3], ...escalasRiesgoPuesto[5]])];

export function nivelesRiesgoPuesto(ajustes: Record<string, string> = {}): 3 | 5 {
  if (ajustes.nivelesRiesgo === "5") return 5;
  if (ajustes.nivelesRiesgo === "3") return 3;
  return ajustes.riesgoPuesto === escalasRiesgoPuesto[5].join(", ") ? 5 : 3;
}

export const apartadosConfiguracionPuestos = [
  "Niveles Riesgo", "Documentos Solicitar", "Documentos Facilitar", "Diligencias Adicionales",
  "Carta Modelo", "Contacto Organización", "Cuestionarios a Puestos", "Preguntas Cuestionarios",
  "Alerta Nuevo Usuario", "Campos Adicionales Alta", "Tipos de Documentos de Personal",
];
