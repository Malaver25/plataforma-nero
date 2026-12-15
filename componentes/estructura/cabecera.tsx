"use client";
import Link from "next/link";
import { useDemo } from "@/contexto/demostracion";
import { modo } from '@/api/cliente';
import { SalidaApi, useAccesoApi } from '@/contexto/acceso-api';

export default function Cabecera({ area }: { area: "plataforma" | "empresa" }) {
  const usuario = useAccesoApi()?.usuario;
  if (usuario?.ambito === 'empresarial' && area === 'empresa') return (
    <header className="nero-cabecera">
      <span className="nero-area">AYTANA · Sistema de gestión organizacional</span>
      <span className="nero-cabecera-perfil [overflow-wrap:anywhere]">{usuario.razonSocial} · {usuario.nombre}</span>
      <SalidaApi />
    </header>
  );
  if (modo === 'api') return <header className="nero-cabecera"><span className="nero-area">AYTANA · Administración de plataforma</span><span className="nero-cabecera-perfil">Sesión global · API</span><SalidaApi /></header>;
  return <CabeceraDemo area={area} />;
}
function CabeceraDemo({ area }: { area: 'plataforma' | 'empresa' }) {
  const { empresas, empresaActual, usuarios, usuarioActual } = useDemo();
  const empresa = empresas.find(e => e.id === empresaActual);
  const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
  return (
    <header className="nero-cabecera">
      <span className="nero-area">AYTANA · {area === "plataforma" ? "Administración de plataforma" : "Sistema de gestión organizacional"}</span>
      <span className="nero-cabecera-perfil">{area === "plataforma" ? "Administrador de plataforma" : `${empresa?.nombreComercial || empresa?.razonSocial} · ${usuario?.nombre}`} · Demo</span>
      {area === "empresa" && <Link className="nero-enlace" href="/plataforma/empresas">Cambiar empresa en demo</Link>}
    </header>
  );
}
