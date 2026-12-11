"use client";
import { usePathname } from "next/navigation";
import { Carga, type VistaCarga } from "./skeleton";

function vistaRuta(path: string): VistaCarga {
  const ruta = path.toLowerCase().replace(/^\/gestion\/?/, "");
  if (!ruta) return "dashboard";
  if (/calendario|programacion/.test(ruta)) return "calendario";
  if (/estadisticas|analytics|indicadores/.test(ruta)) return "dashboard";
  if (/document|iperc|evidencia/.test(ruta)) return "documentos";
  if (/configuracion|invitar|nueva/.test(ruta)) return "formulario";
  return "tabla";
}
export default function CargaGestion() {
  return <Carga vista={vistaRuta(usePathname())} />;
}
