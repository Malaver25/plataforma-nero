"use client";

import { useCallback, useState, type FormEvent } from "react";
import { descargar } from "@/componentes/modulos/descargar";
import { useFormatoFechas } from "@/componentes/modulos/formato-fechas";
import { api, NormaDuplicada, ErrorHttp, mensajeApi } from "@/api/cliente";
import { useConsultaApi } from "@/api/consultas";
import type { NormaApi } from "@/api/contratos";
import { Carga } from "@/componentes/estructura/skeleton";
import { DetalleDatos, ModalRegistro } from "@/componentes/modulos/acciones-registro";
import { CamposRegistro } from "@/componentes/modulos/campos-registro";
import { DirectorioEstructura, type PropsEditor } from "@/componentes/organizacion/directorio-estructura";
import { useAccesoApi } from "@/contexto/acceso-api";
import { descripcion, opciones } from "@/modulos/definiciones";

const campos = [opciones("tipo", "Tipo", ["Norma", "Objetivo"], true), descripcion];
async function listar(query: string, signal: AbortSignal) {
  const { normas, ...pagina } = await api.normas(query, signal);
  return { filas: normas, ...pagina };
}

function DetalleNorma({ id }: { id: string }) {
  const fecha = useFormatoFechas();
  const cargar = useCallback((signal: AbortSignal) => api.norma(id, signal), [id]);
  const { data, error, reintentar } = useConsultaApi(id, cargar);
  if (error) return <div role="alert">{error} <button className="nero-enlace" onClick={reintentar}>Reintentar</button></div>;
  if (!data) return <Carga vista="detalle" etiqueta="Cargando norma u objetivo" />;
  const d = data.norma;
  const acciones: Record<string,string> = { "normas.crear":"Creación", "normas.editar":"Edición", "normas.archivar":"Archivado", "normas.restaurar":"Restauración" };
  return <><DetalleDatos datos={{
    "Nombre o título": d.nombre, Estado: d.estado, Tipo: d.tipo, Descripción: d.descripcion || "—", Archivado: d.archivado,
  }} />
    <h3 className="nero-subtitulo">Historial de cambios</h3>
    <ul className="nero-historial">{data.historial.map((evento,i) =>
      <li key={i}>{acciones[evento.accion]} · {fecha(evento.fecha)}</li>)}</ul>
  </>;
}

function EditorNorma({ anterior, membresiaId, cerrar }: PropsEditor<NormaApi>) {
  const [nombre, nombrar] = useState(anterior?.nombre ?? "");
  const [estado, seleccionar] = useState<NormaApi["estado"]>(anterior?.estado ?? "Activa");
  const [valores, cambiar] = useState({ tipo: anterior?.tipo ?? "", descripcion: anterior?.descripcion ?? "" });
  const [error, informar] = useState("");
  const [obsoleto, bloquear] = useState(false);
  const [guardando, guardar] = useState(false);
  async function enviar(e: FormEvent) {
    e.preventDefault();
    const { tipo, descripcion } = valores;
    if (guardando || obsoleto || (tipo !== "Norma" && tipo !== "Objetivo")) return;
    if (!nombre.trim()) return informar("Escribe el nombre o título.");
    guardar(true);
    informar("");
    try {
      await api.guardarNorma(membresiaId, { nombre: nombre.trim(), estado, tipo, descripcion: descripcion || null }, anterior);
      cerrar("Registro guardado.");
    } catch (e) {
      bloquear(!(e instanceof NormaDuplicada) && e instanceof ErrorHttp && [404, 409].includes(e.status));
      informar(mensajeApi(e));
    } finally { guardar(false); }
  }
  return <form className="nero-tarjeta" onSubmit={enviar} aria-busy={guardando}>
    <h2>{anterior ? "Editar norma u objetivo" : "Nueva norma u objetivo"}</h2>
    <fieldset disabled={guardando || obsoleto}>
      <div className="nero-form-grid mb-4">
        <div className="nero-campo"><label htmlFor="nombre-modulo">Nombre o título *</label>
          <input id="nombre-modulo" required maxLength={160} value={nombre} onChange={e => nombrar(e.target.value)} />
        </div>
        <div className="nero-campo"><label htmlFor="estado-registro">Estado *</label>
          <select id="estado-registro" required value={estado} onChange={e => seleccionar(e.target.value === "Activa" ? "Activa" : "Inactiva")}>
            <option>Activa</option><option>Inactiva</option>
          </select>
        </div>
      </div>
      <CamposRegistro campos={campos} valores={valores}
        cambiar={(id, valor) => cambiar(v => ({ ...v, [id]: valor }))}
        opcionesCampo={campo => campo.opciones?.map(nombre => ({ id: nombre, nombre })) ?? []}
        sinOpciones={() => null} />
      <div className="nero-campo mt-4">
        <label htmlFor="adjuntos-norma">Adjuntos</label>
        <input type="file" id="adjuntos-norma" disabled />
        <small>La carga de adjuntos aún no está disponible.</small>
      </div>
    </fieldset>
    {error && <p role="alert" className="nero-error">{error}</p>}
    <div className="nero-acciones">
      {!obsoleto && <button className="nero-boton" disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</button>}
      <button type="button" className="nero-boton nero-secundario" disabled={guardando} onClick={() => cerrar("")}>{obsoleto ? "Actualizar listado" : "Cancelar"}</button>
    </div>
  </form>;
}

function ArchivoNorma({ registro, membresiaId, actualizar }: {
  registro: NormaApi; membresiaId: string; actualizar: (aviso: string) => void;
}) {
  const [abierto, abrir] = useState(false);
  const [ocupado, esperar] = useState(false);
  const [error, informar] = useState("");
  const accion = registro.archivado ? "Restaurar" : "Archivar";
  const tituloId = "archivo-" + registro.id;
  async function confirmar() {
    if (ocupado) return;
    esperar(true);
    try {
      await api.cambiarArchivoNorma(membresiaId, registro);
      abrir(false);
      actualizar(registro.archivado ? "Registro restaurado." : "Registro archivado.");
    } catch (e) { informar(mensajeApi(e)); }
    finally { esperar(false); }
  }
  return <>
    <button className="nero-enlace" aria-label={accion + " " + registro.nombre}
      onClick={() => { informar(""); abrir(true); }}>{accion}</button>
    {abierto && <ModalRegistro tituloId={tituloId} cerrar={() => !ocupado && abrir(false)}>
      <h2 id={tituloId} className="nero-subtitulo">¿{accion} «{registro.nombre}»?</h2>
      {error && <p role="alert" className="nero-error">{error}</p>}
      <div className="nero-acciones">
        <button className="nero-boton nero-secundario" disabled={ocupado} onClick={() => abrir(false)}>Cancelar</button>
        <button className="nero-boton" disabled={ocupado} onClick={confirmar}>{ocupado ? "Guardando…" : accion}</button>
      </div>
    </ModalRegistro>}
  </>;
}

function ExportarNormas({ query, disponible }: {query: string; disponible: boolean}) {
  const [ocupado, esperar] = useState(false);
  const [error, informar] = useState("");
  async function exportar() {
    esperar(true);
    informar("");
    try { descargar(await api.exportarNormas(query), "aytana-organizacion-normas.csv"); }
    catch (e) { informar(mensajeApi(e)); }
    finally { esperar(false); }
  }
  return <>
    <button className="nero-boton nero-secundario" onClick={exportar} disabled={ocupado || !disponible}>
      {ocupado ? "Exportando…" : "Exportar CSV"}
    </button>
    {error && <p role="alert" className="nero-error">{error}</p>}
  </>;
}

export default function NormasPage() {
  const usuario = useAccesoApi()?.usuario;
  const [estado, filtrar] = useState("");
  const [orden, ordenar] = useState("recientes");
  const [vista, seleccionar] = useState("false");
  if (usuario?.ambito !== "empresarial" || !usuario.permisos.includes("normas.consultar")) return null;
  const filtros = new URLSearchParams({ orden, archivados: vista });
  if (estado) filtros.set("estado", estado);
  return <DirectorioEstructura<NormaApi> key={usuario.membresiaId} usuario={usuario} tipo="normas"
    filtros={filtros.toString()} listar={listar} Editor={EditorNorma} Detalle={DetalleNorma} nombre={n => n.nombre}
    accionExtra={(registro, actualizar) => usuario.permisos.includes(registro.archivado ? "normas.restaurar" : "normas.archivar")
      ? <ArchivoNorma registro={registro} membresiaId={usuario.membresiaId} actualizar={actualizar} /> : null}
    controles={(query, disponible) => <div className="mb-4 flex flex-wrap items-end gap-3">
      <div className="nero-campo"><label htmlFor="vista">Registros</label>
        <select id="vista" value={vista} onChange={e => seleccionar(e.target.value)}>
          <option value="false">Activos</option><option value="true">Archivados</option>
        </select>
      </div>
      <div className="nero-campo"><label htmlFor="estado">Estado</label>
        <select id="estado" value={estado} onChange={e => filtrar(e.target.value)}>
          <option value="">Todos</option><option>Activa</option><option>Inactiva</option>
        </select>
      </div>
      <div className="nero-campo"><label htmlFor="orden">Ordenar</label>
        <select id="orden" value={orden} onChange={e => ordenar(e.target.value)}>
          <option value="recientes">Últimos creados</option><option value="nombre">Nombre</option><option value="estado">Estado</option>
        </select>
      </div>
      {usuario.permisos.includes("normas.exportar") && <ExportarNormas query={query} disponible={disponible} />}
    </div>}
    columnas={{
      Nombre: n => <strong>{n.nombre}</strong>,
      Estado: n => <span className="nero-estado" data-estado={n.estado}>{n.estado}</span>,
      Tipo: n => n.tipo, Descripción: n => n.descripcion || "—",
    }} />;
}
