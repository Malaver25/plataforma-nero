"use client";

import { useId, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useModulosDemo, type Registro } from "@/contexto/modulos-demo";
import { useDemo } from "@/contexto/demostracion";
import { moduloVerificado } from "@/modulos/gestion-verificada";
import { useFormatoFechas } from "./formato-fechas";
import { registroProtegido } from "@/modulos/flujos";
import { buscarSeccion } from "@/modulos/catalogo";

export function DetalleDatos({ datos }: { datos: Record<string, unknown> }) {
  return <dl className="grid gap-4 sm:grid-cols-2">{Object.entries(datos).map(([campo, valor]) => <div key={campo} className="min-w-0"><dt className="font-semibold">{campo}</dt><dd className="whitespace-pre-wrap break-words">{typeof File !== "undefined" && valor instanceof File ? <button className="nero-enlace" type="button" onClick={() => { const url = URL.createObjectURL(valor); const enlace = document.createElement("a"); enlace.href = url; enlace.download = valor.name; enlace.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }}>{valor.name} · Descargar</button> : valor && typeof valor === "object" ? <DetalleDatos datos={valor as Record<string, unknown>} /> : typeof valor === "boolean" ? valor ? "Sí" : "No" : String(valor ?? "—") || "—"}</dd></div>)}</dl>;
}

export function AccionesRegistro({ nombre, detalle, editar, eliminar, motivoBloqueo, confirmacion }: {
  motivoBloqueo?: string; nombre: string; detalle: ReactNode; editar?: () => void;
  eliminar?: () => string | undefined | Promise<string | undefined>; confirmacion?: ReactNode;
}) {
  const [modal, setModal] = useState<"detalle" | "eliminar" | null>(null);
  const [error, setError] = useState("");
  const [eliminando, setEliminando] = useState(false);
  async function confirmar() {
    if (!eliminar || eliminando || motivoBloqueo) return;
    setEliminando(true);
    try {
      const problema = await eliminar();
      if (problema) setError(problema);
      else setModal(null);
    } catch {
      setError("No se pudo completar la eliminación.");
    } finally { setEliminando(false); }
  }
  const id = useId();
  const paths = { Detalles: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>, Editar: <><path d="m4 16-1 5 5-1L21 7l-4-4L4 16Z" /><path d="m14 6 4 4" /></>, Eliminar: <><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" /></> };
  return <div className="flex items-center gap-2">
    {(["Detalles", ...(editar ? ["Editar"] : []), ...(eliminar ? ["Eliminar"] : [])] as (keyof typeof paths)[]).map(accion => <button key={accion} type="button" title={accion} aria-label={`${accion} ${nombre}`} className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border bg-white focus-visible:outline-2 focus-visible:outline-offset-2 ${accion === "Eliminar" ? "border-red-200 text-red-700 hover:bg-red-50" : accion === "Editar" ? "border-blue-200 text-blue-700 hover:bg-blue-50" : "border-slate-300 text-slate-600 hover:bg-slate-100"}`} onClick={() => { setError(""); if (accion === "Editar") editar?.(); else setModal(accion === "Detalles" ? "detalle" : "eliminar"); }}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[accion]}</svg></button>)}
    {modal && <ModalRegistro tituloId={id} cerrar={() => setModal(null)}>
      <h2 id={id} className="mb-5 text-xl font-semibold">{modal === "detalle" ? "Detalles" : "Eliminar"}: {nombre}</h2>
      {modal === "detalle" ? detalle : confirmacion ?? <p>¿Eliminar «{nombre}» de la demostración? Se comprobarán sus dependencias antes de eliminarlo. Esta acción no se puede deshacer.</p>}
      {(error || (modal === "eliminar" && motivoBloqueo)) && <p role="alert" className="nero-error">{motivoBloqueo || error}</p>}
      <div className="mt-6 flex justify-end gap-3">
        <button autoFocus type="button" disabled={eliminando} className="nero-boton nero-secundario" onClick={() => setModal(null)}>{modal === "detalle" ? "Cerrar" : "Cancelar"}</button>
        {modal === "eliminar" && <button disabled={!!motivoBloqueo || eliminando} type="button" className="rounded-lg bg-red-700 px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" onClick={confirmar}>{eliminando ? "Eliminando…" : "Eliminar"}</button>}
      </div>
    </ModalRegistro>}
  </div>;
}

export function AccionesModulo({ registro, editar }: { registro: Registro; editar?: () => void }) {
  const formatoFecha = useFormatoFechas();
  const estandar = moduloVerificado(registro.clave);
  const { opcionesCampo, eliminar, motivoNoEliminar } = useModulosDemo();
  const { usuarios, usuarioActual, empresaActual, puestos } = useDemo();
  const router = useRouter();
  const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
  const puesto = puestos.find(p => p.id === usuario?.puestoId && p.empresaId === empresaActual);
  const nivel = puesto?.permisos[registro.clave] || puesto?.permisos[registro.clave.split("/")[0]];
  const puedeEditar = usuario?.rol === "Administrador" || (usuario?.rol === "Operador" && ["Edición", "Revisión", "Aprobación"].includes(nivel || ""));
  const inmutable = registroProtegido(registro);
  const campos = buscarSeccion(registro.clave)?.campos || [];
  const datos = Object.fromEntries(Object.entries(registro.valores).map(([id, valor]) => { const campo = campos.find(c => c.id === id); return [campo?.etiqueta || id, campo?.referencia ? valor.split("|").map(v => opcionesCampo(campo).find(o => o.id === v)?.nombre || v).join(", ") : campo?.tipo === "casilla" ? valor === "si" ? "Sí" : "No" : estandar && campo?.tipo === "fecha" ? formatoFecha(valor) : valor]; }));
  return <AccionesRegistro motivoBloqueo={motivoNoEliminar(registro.id)} nombre={registro.nombre} detalle={<DetalleDatos datos={{ Nombre: registro.nombre, Estado: registro.estado, Archivado: registro.archivado, ...datos, Archivos: estandar ? registro.archivos.map(f => ({ Archivo: f, Nombre: f.name, Bytes: f.size, Tipo: f.type })) : registro.archivos.map(f => f.name).join(", "), Historial: registro.historial, Versiones: registro.versiones?.map(v => ({ ...v, archivos: estandar ? v.archivos : v.archivos.map(f => f.name) })) }} />} editar={!inmutable && puedeEditar ? editar || (() => router.push(`/gestion/${registro.clave}?editar=${registro.id}`)) : undefined} eliminar={!inmutable && usuario?.rol === "Administrador" ? () => eliminar(registro.id) : undefined} />;
}

export function AccionesEntidad({ tipo, registro, editar }: { tipo: "usuarios" | "sedes" | "procesos" | "puestos"; registro: { id: string; nombre: string }; editar: () => void }) {
  const { usuarios, empresaActual, usuarioActual, puestos } = useDemo();
  const { eliminarEstructura } = useModulosDemo();
  const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
  const puesto = puestos.find(p => p.id === usuario?.puestoId && p.empresaId === empresaActual);
  const modulo = tipo === "usuarios" || tipo === "puestos" ? "personas" : "organizacion";
  const nivel = puesto?.permisos[modulo + "/" + tipo] || puesto?.permisos[modulo];
  const puedeEditar = usuario?.rol === "Administrador" || (usuario?.rol === "Operador" && ["Edición", "Revisión", "Aprobación"].includes(nivel || ""));
  return <AccionesRegistro nombre={registro.nombre} detalle={<DetalleDatos datos={registro} />} editar={puedeEditar ? editar : undefined} eliminar={usuario?.rol === "Administrador" ? () => eliminarEstructura(tipo, registro.id) : undefined} />;
}

export function ModalRegistro({ tituloId, cerrar, children }: { tituloId: string; cerrar: () => void; children: ReactNode }) {
  return <dialog ref={element => { if (element && !element.open) element.showModal(); }} onCancel={cerrar} aria-labelledby={tituloId} className="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-3xl overflow-auto rounded-xl border border-slate-200 bg-white p-6 text-nero-azul shadow-xl backdrop:bg-slate-950/50">{children}</dialog>;
}
