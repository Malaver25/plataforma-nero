import type { Registro } from "../contexto/modulos-demo";

export const claveComunicados = "gosst-comunicacion/inicio";
export const estadosRespuesta = [
  "Sin atender",
  "Respuesta enviada / Pendiente de evaluación",
  "Respuesta / Observado",
  "Respuesta / Aprobado",
] as const;

export function agruparComunicados(registros: Registro[], empresa: string) {
  const propios = registros.filter(r => r.clave === claveComunicados && r.empresaId === empresa && !r.archivado);
  return {
    informativos: propios.filter(r => r.valores.tipo === "Informativo"),
    respuestas: estadosRespuesta.map(estado => ({
      estado,
      registros: propios.filter(r => r.valores.tipo === "Requiere respuesta" && r.estado === estado),
    })),
  };
}
