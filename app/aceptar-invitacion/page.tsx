import { Carga } from "@/componentes/estructura/skeleton";
import { Suspense } from "react";
import FormularioInvitacion from "./formulario-invitacion";

export default function InvitacionPage() {
  return (
    <main className="nero-acceso">
      <Suspense fallback={<Carga vista="formulario" etiqueta="Cargando invitación" />}>
        <FormularioInvitacion />
      </Suspense>
    </main>
  );
}
