import { Carga } from "@/componentes/estructura/skeleton";
import { Suspense } from "react";
import FichaEmpresa from "./ficha-empresa";

async function Contenido({ params }: { params: Promise<{ empresaId: string }> }) {
  const { empresaId } = await params;
  return <FichaEmpresa id={empresaId} />;
}

export default function EmpresaPage({ params }: { params: Promise<{ empresaId: string }> }) {
  return (
    <Suspense fallback={<Carga vista="detalle" etiqueta="Cargando ficha de empresa" />}>
      <Contenido params={params} />
    </Suspense>
  );
}
