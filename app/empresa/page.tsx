"use client";

import Link from "next/link";
import { MarcaAcceso } from "@/componentes/estructura/comprobando-sesion";
import { SalidaApi, useAccesoApi } from "@/contexto/acceso-api";

export default function PanelEmpresa() {
  const usuario = useAccesoApi()?.usuario;
  if (!usuario) return <Link href="/login">Volver al inicio de sesión</Link>;
  if (usuario.ambito !== "empresarial" || !usuario.empresaId || !usuario.membresiaId) return null;
  return (
    <main className="nero-acceso">
      <section className="nero-tarjeta">
        <MarcaAcceso />
        <h1>{usuario.razonSocial}</h1>
        <p>Panel de empresa · Membresía activa</p>
        <p>Los módulos operativos aún no están disponibles en este panel.</p>
        <div className="nero-acciones"><SalidaApi /></div>
      </section>
    </main>
  );
}
