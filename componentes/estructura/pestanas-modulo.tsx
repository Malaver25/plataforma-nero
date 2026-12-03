"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { modulos, rutaSeccion, seccionesPrincipales } from "@/modulos/catalogo";
import { grupoPersonas } from "@/modulos/navegacion-personas";
import { grupoGosst } from "@/modulos/gosst";
import { grupoOrganizacion, vistaOrganizacion, vistasProcesosDepartamentos } from "@/modulos/navegacion-organizacion";

export default function PestanasModulo() {
  const ruta = usePathname();
  const modulo = modulos.find((item) => ruta === "/gestion/" + item.id || ruta.startsWith("/gestion/" + item.id + "/"));
  if (!modulo) return null;
  const activa = modulo.secciones.filter((seccion) => ruta === rutaSeccion(modulo.id, seccion.id) || (seccion.id && ruta.startsWith(rutaSeccion(modulo.id, seccion.id) + "/"))).sort((a, b) => b.id.length - a.id.length)[0];
  const grupo = modulo.id === "personas" ? grupoPersonas(activa?.id || "") : modulo.id === "organizacion" ? grupoOrganizacion(activa?.id || "") : grupoGosst(modulo.id, activa?.id || "");
  const idActiva = grupo?.id ?? (activa?.modo === "configuracion" ? "configuracion" : activa?.id);
  const vistaActiva = modulo.id === "organizacion" ? vistaOrganizacion(activa?.id || "") : activa?.id === "configuracion-puestos" ? "configuracion" : activa?.id;
  return <>
    <nav className={modulo.id === "gosst-proyectos" ? "nero-pestanas grid grid-cols-2 overflow-visible sm:grid-cols-3 lg:grid-cols-6" : "nero-pestanas"} aria-label={"Apartados de " + modulo.titulo}>{seccionesPrincipales(modulo).map((seccion) => <Link className={modulo.id === "gosst-proyectos" ? "flex min-w-0 items-center justify-center break-words text-center whitespace-normal" : undefined} key={seccion.id} href={rutaSeccion(modulo.id, seccion.id)} aria-current={idActiva === seccion.id ? "page" : undefined}>{seccion.titulo}</Link>)}</nav>
    {grupo?.vistas && <section className="nero-tarjeta nero-seccion" aria-label={"Vistas de " + grupo.titulo}>
      <p className="nero-sobretitulo">{grupo.titulo}</p>
      <nav className="nero-acciones" aria-label={"Vistas de " + grupo.titulo}>{grupo.vistas.map(vista => <Link key={vista.id} href={rutaSeccion(modulo.id, vista.id)} className={vistaActiva === vista.id ? "nero-boton" : "nero-boton nero-secundario"} aria-current={vistaActiva === vista.id ? "page" : undefined}>{vista.titulo}</Link>)}</nav>
      {modulo.id === "organizacion" && vistaActiva === "procesos" && <nav className="nero-acciones mt-4 border-t border-slate-200 pt-4" aria-label="Vistas de Procesos y departamentos">{vistasProcesosDepartamentos.map(vista => <Link key={vista.id} href={rutaSeccion(modulo.id, vista.id)} className={activa?.id === vista.id ? "nero-boton" : "nero-boton nero-secundario"} aria-current={activa?.id === vista.id ? "page" : undefined}>{vista.titulo}</Link>)}</nav>}
    </section>}
  </>;
}
