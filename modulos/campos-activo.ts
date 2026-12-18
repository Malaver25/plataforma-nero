import { area, opciones, referencia, responsable, sede, texto } from "./definiciones";

export const camposActivo = [
  sede, texto("codigo", "Acrónimo / ID"),
  opciones("tipo", "Tipo de activo", ["Información", "Tecnología", "Instalación", "Otro"]),
  responsable, opciones("clasificacion", "Clasificación", ["Pública", "Interna", "Confidencial"]),
  area("descripcion", "Detalle de la ubicación"), referencia("puestoPropietario", "Puesto propietario", "puestos"),
  area("configuracionActivo", "Configuración del activo"),
];
