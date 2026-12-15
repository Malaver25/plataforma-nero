"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import EstructuraAplicacion from "@/componentes/estructura/estructura-aplicacion";
import { apartadosEmpresariales, useAccesoApi } from "@/contexto/acceso-api";

export default function EstructuraOrganizacion({ children }: { children: React.ReactNode }) {
  const usuario = useAccesoApi()?.usuario;
  const ruta = usePathname();
  if (usuario?.ambito !== "empresarial") return null;
  const apartados = apartadosEmpresariales(usuario, "organizacion");
  return <EstructuraAplicacion area="empresa">
    <div className="nero-contenido"><main>
      <nav className="nero-pestanas flex-wrap" aria-label="Estructura de organización">
        {apartados.map(a =>
          <Link key={a.ruta} href={a.ruta} aria-current={ruta === a.ruta ? "page" : undefined}>{a.titulo}</Link>)}
      </nav>
      {children}
    </main></div>
  </EstructuraAplicacion>;
}
