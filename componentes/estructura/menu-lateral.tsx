"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { modo } from '@/api/cliente';
import { useAccesoApi } from '@/contexto/acceso-api';
import { modulos, gruposModulos, rutaSeccion, seccionesPrincipales } from "@/modulos/catalogo";

const gruposGestion = [
  { titulo: "Mi espacio", enlaces: [{ texto: "Inicio", url: "/gestion" }] },
  ...gruposModulos.map(grupo => ({ titulo: grupo.titulo, enlaces: grupo.modulos.map((modulo) => ({ texto: modulo.titulo, url: rutaSeccion(modulo.id, (modulo.id === "organizacion" ? seccionesPrincipales(modulo)[0] : modulo.secciones[0]).id) })) })),
];
const gruposPlataforma = [{ titulo: "Administración", enlaces: [
  { texto: "Inicio", url: "/plataforma" },
  { texto: "Empresas", url: "/plataforma/empresas" },
  { texto: "Crear empresa", url: "/plataforma/empresas/nueva" },
] }];

export default function MenuLateral({ area }: { area: "plataforma" | "empresa" }) {
  const ruta = usePathname();
  const acceso = useAccesoApi();
  const [abierto, setAbierto] = useState(false);
  const grupos = area === "plataforma" ? gruposPlataforma.map(g => ({ ...g, enlaces: g.enlaces.filter(e => modo !== 'api' || acceso?.usuario?.permisos.includes(e.url.endsWith('/nueva') ? 'empresas.crear' : 'empresas.consultar')) })) : gruposGestion;
  const urls = grupos.flatMap((grupo) => grupo.enlaces.map((enlace) => enlace.url));
  const moduloActual = modulos.find((modulo) => ruta === "/gestion/" + modulo.id || ruta.startsWith("/gestion/" + modulo.id + "/"));
  const activa = area === "empresa" && moduloActual ? rutaSeccion(moduloActual.id, (moduloActual.id === "organizacion" ? seccionesPrincipales(moduloActual)[0] : moduloActual.secciones[0]).id) : urls.filter((url) => ruta === url || ruta.startsWith(url + "/")).sort((a, b) => b.length - a.length)[0];

  return (
    <aside className="nero-lateral" data-abierto={abierto}>
      <Link href={area === "plataforma" ? "/plataforma" : "/gestion"} className="nero-marca" aria-label="AYTANA, inicio">
        <span aria-hidden="true">A</span><span className="nero-marca-texto">AYTANA<small>Gestión organizacional</small></span>
      </Link>
      <button className="nero-menu-toggle" type="button" aria-expanded={abierto} aria-controls="navegacion-principal" onClick={() => setAbierto(!abierto)}>{abierto ? "Ocultar menú" : "Mostrar menú"}</button>
      <nav id="navegacion-principal" aria-label="Menú principal">
        {grupos.map((grupo) => <div key={grupo.titulo}>
          <p className="nero-lateral-titulo">{grupo.titulo}</p>
          {grupo.enlaces.map((enlace) => <Link key={enlace.url} href={enlace.url} onClick={() => setAbierto(false)} aria-current={activa === enlace.url ? "page" : undefined}>{enlace.texto}</Link>)}
        </div>)}
      </nav>
      <div className="nero-lateral-pie"><span className="nero-lateral-demo">{modo === 'api' ? 'Modo API · Administración global' : 'Modo demostración'}</span><Link href="/login">Volver al acceso</Link></div>
    </aside>
  );
}
