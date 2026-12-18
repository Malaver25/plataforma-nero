"use client";

import Link from "next/link";
import { api } from "@/api/cliente";
import { useConsultaApi } from "@/api/consultas";
import type { UsuarioEmpresaApi } from "@/api/contratos";
import { Carga } from "@/componentes/estructura/skeleton";

export function SeguimientoEmpresa({ usuario }: { usuario: UsuarioEmpresaApi }) {
  const { data, error, reintentar } = useConsultaApi(usuario.membresiaId, api.visibilidadInicio);
  if (error) return <p className="nero-error" role="alert">{error} <button className="nero-enlace" onClick={reintentar}>Reintentar</button></p>;
  if (!data) return <Carga vista="detalle" etiqueta="Cargando preferencias de inicio" />;
  if (!data.indicadores && !data.paneles) return null;

  return <section className="nero-seccion">
    <div className="nero-seccion-cabecera">
      <h2>Seguimiento del sistema</h2>
      {usuario.permisos.includes("personalizacion.consultar") &&
        <Link className="nero-enlace" href="/empresa/organizacion/personalizacion">Configurar paneles</Link>}
    </div>
    <div className="nero-columnas">
      {data.indicadores && <section className="nero-tarjeta">
        <h3>Indicadores de seguimiento</h3>
        <p className="nero-texto-secundario">Los indicadores aún no están disponibles.</p>
      </section>}
      {data.paneles && <section className="nero-tarjeta">
        <h3>Paneles de pendientes</h3>
        <p className="nero-texto-secundario">El seguimiento de vencimientos y revisiones aún no está disponible.</p>
      </section>}
    </div>
  </section>;
}
