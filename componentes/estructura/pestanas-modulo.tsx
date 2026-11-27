"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { modulos, rutaSeccion, seccionesPrincipales } from "@/modulos/catalogo";

export default function PestanasModulo() {
  const ruta = usePathname();
  const modulo = modulos.find((item) => ruta === "/gestion/" + item.id || ruta.startsWith("/gestion/" + item.id + "/"));
  if (!modulo) return null;
  const activa = modulo.secciones.filter((seccion) => ruta === rutaSeccion(modulo.id, seccion.id) || (seccion.id && ruta.startsWith(rutaSeccion(modulo.id, seccion.id) + "/"))).sort((a, b) => b.id.length - a.id.length)[0];
  const idActiva = activa?.modo === "configuracion" ? "configuracion" : activa?.id;
  return <nav className="nero-pestanas" aria-label={"Apartados de " + modulo.titulo}>{seccionesPrincipales(modulo).map((seccion) => <Link key={seccion.id} href={rutaSeccion(modulo.id, seccion.id)} aria-current={idActiva === seccion.id ? "page" : undefined}>{seccion.titulo}</Link>)}</nav>;
}
