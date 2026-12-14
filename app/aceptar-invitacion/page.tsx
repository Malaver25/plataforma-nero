import { Carga } from "@/componentes/estructura/skeleton";
import { Suspense } from "react";
import { modo } from "@/api/cliente";
import AceptarApi from "./aceptar-api";
import FormularioInvitacion from "./formulario-invitacion";

export default function InvitacionPage() {
  return (
    <main className="nero-acceso">
      <Suspense fallback={<Carga vista="formulario" etiqueta="Cargando invitación" />}>
        {modo === 'api' ? <AceptarApi /> : <FormularioInvitacion />}
      </Suspense>
    </main>
  );
}
