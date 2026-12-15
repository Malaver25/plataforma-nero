"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { modo } from '@/api/cliente';
import { rutaEmpresarial, useAccesoApi } from '@/contexto/acceso-api';
import { modulos, gruposModulos, rutaSeccion, seccionesPrincipales } from "@/modulos/catalogo";

function rutaDemo(modulo: typeof modulos[number]) {
  return rutaSeccion(modulo.id, (modulo.id === "organizacion" ? seccionesPrincipales(modulo)[0] : modulo.secciones[0]).id);
}
const gruposPlataforma = [{ titulo: "Administración", enlaces: [
  { texto: "Inicio", url: "/plataforma" },
  { texto: "Empresas", url: "/plataforma/empresas" },
  { texto: "Crear empresa", url: "/plataforma/empresas/nueva" },
] }];

export default function MenuLateral({ area }: { area: "plataforma" | "empresa" }) {
  const ruta = usePathname();
  const acceso = useAccesoApi();
  const [abierto, setAbierto] = useState(false);
  const usuario = acceso?.usuario;
  const inicio = area === "plataforma" ? "/plataforma" : modo === "api" ? "/empresa" : "/gestion";
  const grupos = area === "plataforma" ? gruposPlataforma.map(g => ({ ...g, enlaces: g.enlaces.filter(e => modo !== 'api' || usuario?.permisos.includes(e.url.endsWith('/nueva') ? 'empresas.crear' : 'empresas.consultar')) })) : [
    { titulo: "Mi espacio", enlaces: [{ texto: "Inicio", url: inicio }] },
    ...gruposModulos.map(grupo => ({
      titulo: grupo.titulo,
      enlaces: grupo.modulos.map(modulo => ({
        texto: modulo.titulo,
        url: modo === 'demo' ? rutaDemo(modulo) : usuario?.ambito === 'empresarial' ? rutaEmpresarial(usuario, modulo.id) : undefined,
      })),
    })),
  ];
  const urls = grupos.flatMap(grupo => grupo.enlaces.map(enlace => enlace.url)).filter(url => url !== undefined);
  const moduloActual = modo === "demo" && modulos.find(modulo => ruta === "/gestion/" + modulo.id || ruta.startsWith("/gestion/" + modulo.id + "/"));
  const activa = area === "empresa" && moduloActual ? rutaDemo(moduloActual) : urls.filter(url => ruta === url || ruta.startsWith(url + "/")).sort((a, b) => b.length - a.length)[0];

  return (
    <aside className="nero-lateral" data-abierto={abierto}>
      <Link href={inicio} className="nero-marca" aria-label="AYTANA, inicio">
        <span aria-hidden="true">A</span><span className="nero-marca-texto">AYTANA<small>Gestión organizacional</small></span>
      </Link>
      <button className="nero-menu-toggle" type="button" aria-expanded={abierto} aria-controls="navegacion-principal" onClick={() => setAbierto(!abierto)}>{abierto ? "Ocultar menú" : "Mostrar menú"}</button>
      <nav id="navegacion-principal" aria-label="Menú principal">
        {grupos.map((grupo) => <div key={grupo.titulo}>
          <p className="nero-lateral-titulo">{grupo.titulo}</p>
          {grupo.enlaces.map(enlace => enlace.url
            ? <Link key={enlace.url} href={enlace.url} onClick={() => setAbierto(false)} aria-current={activa === enlace.url ? "page" : undefined}>{enlace.texto}</Link>
            : <span key={enlace.texto} aria-disabled="true" title="No disponible" className="flex items-center justify-between gap-2 px-3 py-3 text-sm text-slate-300">
                {enlace.texto}
                <svg aria-hidden="true" width="14" height="14" className="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="4" y="10" width="16" height="12" rx="3" /><path d="M7 10V7a5 5 0 0 1 10 0v3" />
                </svg>
              </span>)}
        </div>)}
      </nav>
      <div className="nero-lateral-pie"><span className="nero-lateral-demo">{modo === 'demo' ? 'Modo demostración' : area === 'empresa' ? 'Acceso empresarial' : 'Modo API · Administración global'}</span>
        {inicio !== '/empresa' && <Link href="/login">Volver al acceso</Link>}
      </div>
    </aside>
  );
}
