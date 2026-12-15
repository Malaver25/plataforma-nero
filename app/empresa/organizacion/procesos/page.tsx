"use client";

import { useCallback, useState, type FormEvent } from "react";
import { api, ErrorCampoProceso, ErrorHttp, mensajeApi } from "@/api/cliente";
import { useConsultaApi } from "@/api/consultas";
import type { DatosProceso, ProcesoApi } from "@/api/contratos";
import { Carga } from "@/componentes/estructura/skeleton";
import { DetalleDatos } from "@/componentes/modulos/acciones-registro";
import { EstadoVacio, Paginacion } from "@/componentes/modulos/presentacion-compartida";
import { CamposProceso, validarEstructura, type ErroresProceso } from "@/componentes/organizacion/campos-proceso";
import { DirectorioEstructura, type PropsEditor } from "@/componentes/organizacion/directorio-estructura";
import { useAccesoApi } from "@/contexto/acceso-api";

const tipos = [
  { valor: "estrategico", etiqueta: "Estratégico" },
  { valor: "operativo", etiqueta: "Operativo" },
  { valor: "apoyo", etiqueta: "Apoyo" },
] as const;
const etiqueta = (p: ProcesoApi) => tipos.find(t => t.valor === p.tipo)?.etiqueta;
async function listar(query: string, signal: AbortSignal) {
  const { procesos, ...pagina } = await api.procesos(query, signal);
  return { filas: procesos, ...pagina };
}

export default function ProcesosPage() {
  const usuario = useAccesoApi()?.usuario;
  if (usuario?.ambito !== "empresarial" || !usuario.permisos.includes("procesos.consultar") || !usuario.permisos.includes("sedes.consultar")) return null;
  return <DirectorioEstructura<ProcesoApi> key={usuario.membresiaId} usuario={usuario} tipo="procesos"
    listar={listar} eliminar={api.eliminarProceso} Editor={EditorProceso} Detalle={DetalleProceso}
    nombre={p => p.nombre} columnas={{
      Nombre: p => <strong>{p.nombre}</strong>, Sede: p => p.sede.denominacion, Tipo: etiqueta,
    }} />;
}

function DetalleProceso({ id }: { id: string }) {
  const cargar = useCallback((signal: AbortSignal) => api.proceso(id, signal), [id]);
  const { data, error, reintentar } = useConsultaApi(id, cargar);
  if (error) return <div role="alert">{error} <button className="nero-enlace" onClick={reintentar}>Reintentar</button></div>;
  if (!data) return <Carga vista="detalle" etiqueta="Cargando proceso" />;
  const p = data.proceso;
  return <DetalleDatos datos={{
    Nombre: p.nombre, Sede: p.sede.denominacion, "Tipo de proceso": etiqueta(p),
    Descripción: p.descripcion || "Sin descripción",
    Adjunto: p.conAdjunto ? "Archivo vinculado. Descarga aún no disponible." : "Sin adjunto",
  }} />;
}

function EditorProceso({ anterior, membresiaId, cerrar }: PropsEditor<ProcesoApi>) {
  const [valores, cambiar] = useState<DatosProceso>({
    nombre: anterior?.nombre ?? "", sedeId: anterior?.sede.id ?? "",
    tipo: anterior?.tipo ?? "operativo", descripcion: anterior?.descripcion ?? null,
  });
  const [seleccion, seleccionar] = useState(anterior?.sede);
  const [pagina, ir] = useState(1);
  const cargar = useCallback((signal: AbortSignal) => api.sedes("limite=100&pagina=" + pagina, signal), [pagina]);
  const { data, error, reintentar, cargando } = useConsultaApi(String(pagina), cargar);
  const sedes = (data?.sedes ?? []).map(s => ({ id: s.id, nombre: s.denominacion }));
  if (seleccion && !sedes.some(s => s.id === seleccion.id)) sedes.unshift({ id: seleccion.id, nombre: seleccion.denominacion });
  const [errores, validar] = useState<ErroresProceso>({});
  const [aviso, informar] = useState("");
  const [guardando, guardar] = useState(false);
  const [obsoleto, bloquear] = useState(false);
  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (guardando || obsoleto || !data?.total) return;
    const fallos = validarEstructura(valores, "proceso");
    const nombre = valores.nombre.trim();
    validar(fallos);
    if (Object.keys(fallos).length) return;
    guardar(true); informar("");
    try {
      await api.guardarProceso(membresiaId, { ...valores, nombre, descripcion: valores.descripcion?.trim() || null }, anterior);
      cerrar(anterior ? "Cambios guardados." : "Proceso registrado.");
    } catch (e) {
      if (e instanceof ErrorCampoProceso) {
        validar({ [e.campo]: e.message });
        if (e.status === 400) { seleccionar(undefined); cambiar({ ...valores, sedeId: "" }); reintentar(); }
      } else {
        informar(mensajeApi(e));
        bloquear(e instanceof ErrorHttp && [403, 404, 409].includes(e.status));
      }
      guardar(false);
    }
  }
  return <form className="nero-tarjeta nero-seccion" noValidate onSubmit={enviar} aria-busy={guardando || cargando}>
    <h2>{anterior ? "Editar proceso" : "Nuevo proceso"}</h2>
    {cargando ? <Carga vista="formulario" etiqueta="Cargando sedes" />
      : error ? <div role="alert">{error} <button type="button" className="nero-enlace" onClick={reintentar}>Reintentar</button></div>
      : !data?.total ? <EstadoVacio texto="Necesitas una sede activa para registrar procesos." />
      : <>
        {data.total > data.limite && <Paginacion total={data.total} pagina={data.pagina} cambiar={ir} porPagina={data.limite} singular="sede" plural="sedes" />}
        <fieldset className="nero-form-grid" disabled={guardando || obsoleto}>
          <CamposProceso valores={valores} tipos={tipos} sedes={sedes} errores={errores} cambiar={cambio => {
            if ("sedeId" in cambio) {
              const sede = sedes.find(s => s.id === cambio.sedeId);
              seleccionar(sede && { id: sede.id, denominacion: sede.nombre });
            }
            cambiar({ ...valores, ...cambio });
            validar({ ...errores, [Object.keys(cambio)[0]]: undefined });
          }}>
            <div className="nero-campo">
              <label htmlFor="adjunto-proceso">Adjunto</label>
              <input id="adjunto-proceso" type="file" disabled aria-describedby="estado-adjunto" />
              <small id="estado-adjunto">{anterior?.conAdjunto ? "Se conservará el archivo vinculado. " : ""}La carga de archivos aún no está disponible.</small>
            </div>
          </CamposProceso>
        </fieldset>
      </>}
    {aviso && <p role="alert" className="nero-error">{aviso}</p>}
    <div className="nero-acciones">
      {!obsoleto && !!data?.total && <button className="nero-boton" disabled={guardando}>{guardando ? "Guardando…" : "Guardar proceso"}</button>}
      <button className="nero-boton nero-secundario" type="button" disabled={guardando} onClick={() => cerrar("")}>{obsoleto ? "Actualizar listado" : "Cancelar"}</button>
    </div>
  </form>;
}
