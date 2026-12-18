"use client";

import { CamposRegistro } from "./campos-registro";
import Link from "next/link";
import { type Campo } from "@/modulos/catalogo";
import { useModulosDemo, type Valores } from "@/contexto/modulos-demo";

export function leerValores(formulario: HTMLFormElement, campos: Campo[]): Valores {
  const datos = new FormData(formulario);
  return Object.fromEntries(campos.map((campo) => [campo.id, campo.multiple ? datos.getAll(campo.id).join("|") : campo.tipo === "casilla" ? (datos.has(campo.id) ? "si" : "no") : String(datos.get(campo.id) || "").trim()]));
}

export default function CamposFormulario({ campos, valores, cambiar }: { campos: Campo[]; valores: Valores; cambiar: (id: string, valor: string) => void }) {
  const { opcionesCampo } = useModulosDemo();
  return <CamposRegistro campos={campos} valores={valores} cambiar={cambiar} opcionesCampo={opcionesCampo}
    sinOpciones={referencia => <>No hay opciones disponibles. {referencia.includes("/")
      ? <Link className="nero-enlace" href={"/gestion/" + referencia}>Revisar registros relacionados</Link>
      : "Completa primero la estructura de la organización."}</>} />;
}
