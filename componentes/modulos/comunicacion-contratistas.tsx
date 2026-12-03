"use client";

import { useDemo } from "@/contexto/demostracion";
import { useModulosDemo, type Registro } from "@/contexto/modulos-demo";
import { agruparComunicados, claveComunicados } from "@/modulos/comunicacion-contratistas";

function ListaComunicados({ titulo, registros }: { titulo: string; registros: Registro[] }) {
  return <details className="nero-tarjeta group">
    <summary className="cursor-pointer rounded focus-visible:outline-2">
      <span className="font-semibold">{titulo} ({registros.length})</span>
      <span className="ml-2 inline-block text-sm group-open:hidden">Mostrar registros</span>
      <span className="ml-2 hidden text-sm group-open:inline-block">Ocultar registros</span>
    </summary>
    {registros.length ? <ul className="mt-3 divide-y divide-slate-200">{registros.map(r =>
      <li key={r.id} className="break-words py-2"><strong>{r.nombre}</strong>
        {r.valores.detalle && <p className="whitespace-pre-wrap">{r.valores.detalle}</p>}
      </li>)}</ul> : <p className="mt-3">Sin comunicados</p>}
  </details>;
}

export default function ComunicacionContratistas() {
  const { registros } = useModulosDemo();
  const { empresaActual, usuarioActual, usuarios, puestos } = useDemo();
  const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
  const permisos = puestos.find(p => p.empresaId === empresaActual && p.id === usuario?.puestoId)?.permisos;
  const acceso = permisos?.[claveComunicados] ?? permisos?.["gosst-comunicacion"];
  if (!usuario || (usuario.rol !== "Administrador" && (!acceso || acceso === "Sin acceso"))) {
    return <p className="nero-tarjeta">Sin permiso para consultar los comunicados de esta empresa.</p>;
  }
  const { informativos, respuestas } = agruparComunicados(registros, empresaActual);
  return <section className="space-y-4"><h1>Comunicación con el cliente</h1>
    <ListaComunicados titulo="Comunicados informativos" registros={informativos} />
    <h2>Comunicados que requieren respuesta</h2>
    {respuestas.map(grupo => <ListaComunicados key={grupo.estado} titulo={grupo.estado} registros={grupo.registros} />)}
  </section>;
}
