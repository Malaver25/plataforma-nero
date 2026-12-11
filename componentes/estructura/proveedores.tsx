"use client";
import { Carga } from "@/componentes/estructura/skeleton";
import { Suspense, type ReactNode } from 'react';
import { ProveedorDemo } from '@/contexto/demostracion';
import { ProveedorModulosDemo } from '@/contexto/modulos-demo';
import { PersistenciaDemo } from './persistencia-demo';
import { ProveedorApi } from '@/contexto/acceso-api';
import { modo } from '@/api/cliente';
export default function Proveedores({ children }: { children: ReactNode }) {
  if (modo === 'demo') return <ProveedorDemo><ProveedorModulosDemo><PersistenciaDemo>{children}</PersistenciaDemo></ProveedorModulosDemo></ProveedorDemo>;
  if (modo === 'api') return <Suspense fallback={<main className="nero-acceso"><Carga vista="sesion" etiqueta="Comprobando sesión" /></main>}><ProveedorApi>{children}</ProveedorApi></Suspense>;
  return <main className="nero-acceso"><section className="nero-tarjeta"><h1>Configuración inválida</h1><p role="alert">NEXT_PUBLIC_AYTANA_MODE debe ser demo o api. No se iniciará la demostración automáticamente.</p></section></main>;
}
