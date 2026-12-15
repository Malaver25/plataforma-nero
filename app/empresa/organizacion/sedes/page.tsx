"use client";

import { useCallback, useState, type FormEvent } from "react";
import { api, ErrorHttp, mensajeApi, SedeDuplicada } from "@/api/cliente";
import { useConsultaApi } from "@/api/consultas";
import type { SedeApi } from "@/api/contratos";
import { Carga } from "@/componentes/estructura/skeleton";
import { DetalleDatos } from "@/componentes/modulos/acciones-registro";
import { DirectorioEstructura } from "@/componentes/organizacion/directorio-estructura";
import { CamposSede, camposSede, type ValoresSede } from "@/componentes/organizacion/campos-sede";
import { useAccesoApi } from "@/contexto/acceso-api";

async function listar(query: string, signal: AbortSignal) {
  const { sedes, ...pagina } = await api.sedes(query, signal);
  return { filas: sedes, ...pagina };
}

export default function SedesPage() {
  const usuario = useAccesoApi()?.usuario;
  if (usuario?.ambito !== "empresarial" || !usuario.permisos.includes("sedes.consultar")) return null;
  const columnas: Record<string, (s: SedeApi) => React.ReactNode> = {
    Denominación: s => <><strong>{s.denominacion}</strong><small>{s.acronimo}</small></>,
    Dirección: s => s.direccion || "Sin dirección", Localidad: s => s.localidad || "Sin registrar",
  };
  if (usuario.permisos.includes("procesos.consultar")) columnas.Procesos = s => s.totalProcesos ?? "—";
  return <DirectorioEstructura key={usuario.membresiaId} usuario={usuario} tipo="sedes"
    listar={listar} eliminar={api.eliminarSede} Editor={EditorSede} Detalle={DetalleSede}
    nombre={s => s.denominacion} columnas={columnas} />;
}

function DetalleSede({ id }: { id: string }) {
  const cargar = useCallback((signal: AbortSignal) => api.sede(id, signal), [id]);
  const { data, error, reintentar } = useConsultaApi(id, cargar);
  if (error) return <div role="alert">{error} <button className="nero-enlace" onClick={reintentar}>Reintentar</button></div>;
  if (!data) return <Carga vista="detalle" etiqueta="Cargando sede" />;
  const s = data.sede;
  const campos = Object.fromEntries(camposSede.map(([campo, titulo]) =>
    [titulo, campo === "nombre" ? s.denominacion : s[campo] ?? "Sin registrar"]));
  if (s.totalProcesos !== undefined) campos.Procesos = String(s.totalProcesos);
  return <DetalleDatos datos={campos} />;
}

function EditorSede({ anterior, membresiaId, cerrar }: { anterior?: SedeApi; membresiaId: string; cerrar: (mensaje: string) => void }) {
  const [valores, cambiar] = useState<ValoresSede>({
    nombre: anterior?.denominacion, acronimo: anterior?.acronimo ?? "", direccion: anterior?.direccion ?? "",
    localidad: anterior?.localidad ?? "", provincia: anterior?.provincia ?? "", pais: anterior?.pais ?? "",
  });
  const [errores, validar] = useState<ValoresSede>({});
  const [error, informar] = useState("");
  const [guardando, guardar] = useState(false);
  const [obsoleta, bloquear] = useState(false);
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (guardando || obsoleta) return;
    const fallos: ValoresSede = {};
    for (const [campo, etiqueta, , max] of camposSede) {
      const valor = valores[campo]?.trim() ?? "";
      if (campo === "nombre" && !valor) fallos.nombre = "Escribe la denominación de la sede.";
      else if (valor.length > max) fallos[campo] = `${etiqueta} admite hasta ${max} caracteres.`;
      else if (/\p{Cc}/u.test(valor)) fallos[campo] = "Quita los caracteres de control.";
    }
    validar(fallos);
    if (Object.keys(fallos).length) return;
    guardar(true); informar("");
    try {
      await api.guardarSede(membresiaId, {
        denominacion: valores.nombre?.trim() ?? "", acronimo: valores.acronimo?.trim() || null,
        direccion: valores.direccion?.trim() || null, localidad: valores.localidad?.trim() || null,
        provincia: valores.provincia?.trim() || null, pais: valores.pais?.trim() || null,
      }, anterior);
      cerrar(anterior ? "Cambios guardados." : "Sede registrada.");
    } catch (err) {
      if (err instanceof SedeDuplicada) validar({ nombre: err.message });
      else {
        informar(mensajeApi(err));
        bloquear(err instanceof ErrorHttp && [403, 404, 409].includes(err.status));
      }
      guardar(false);
    }
  }
  return <form className="nero-tarjeta nero-seccion" noValidate onSubmit={enviar} aria-busy={guardando}>
    <h2>{anterior ? "Editar sede" : "Nueva sede"}</h2>
    <fieldset className="nero-form-grid" disabled={guardando || obsoleta}>
      <CamposSede valores={valores} errores={errores} cambiar={(campo, valor) => {
        cambiar({ ...valores, [campo]: valor }); validar({ ...errores, [campo]: undefined });
      }} />
    </fieldset>
    {error && <p role="alert" className="nero-error">{error}</p>}
    <div className="nero-acciones">
      {!obsoleta && <button className="nero-boton" disabled={guardando}>{guardando ? "Guardando…" : "Guardar sede"}</button>}
      <button type="button" className="nero-boton nero-secundario" disabled={guardando} onClick={() => cerrar("")}>{obsoleta ? "Actualizar listado" : "Cancelar"}</button>
    </div>
  </form>;
}
