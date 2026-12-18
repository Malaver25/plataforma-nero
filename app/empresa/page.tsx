"use client";

import { SeguimientoEmpresa } from "@/componentes/organizacion/seguimiento-empresa";
import Link from "next/link";
import EstructuraAplicacion from "@/componentes/estructura/estructura-aplicacion";
import InicioEmpresa from "@/componentes/estructura/inicio-empresa";
import { rutaEmpresarial, useAccesoApi } from "@/contexto/acceso-api";

export default function PanelEmpresa() {
  const usuario = useAccesoApi()?.usuario;
  if (!usuario) return <Link href="/login">Volver al inicio de sesión</Link>;
  if (usuario.ambito !== "empresarial" || !usuario.empresaId || !usuario.membresiaId) return null;
  return (
    <EstructuraAplicacion area="empresa">
      <div className="nero-contenido">
        <InicioEmpresa empresa={usuario.razonSocial} nombre={usuario.nombre}
          descripcion="Los módulos con candado aún no están disponibles para tu cuenta."
          resumen={[
            { titulo: "Nombre completo", valor: usuario.nombre },
            { titulo: "Correo electrónico", valor: usuario.correo },
            { titulo: "Rol empresarial", valor: usuario.rol },
          ]}
          destino={modulo => rutaEmpresarial(usuario, modulo.id)}
        >
          <SeguimientoEmpresa key={usuario.membresiaId} usuario={usuario} />
        </InicioEmpresa>
      </div>
    </EstructuraAplicacion>
  );
}
