"use client";

import { useCallback, useState, type FormEvent } from "react";
import { api, ErrorDepartamento, ErrorHttp, mensajeApi } from "@/api/cliente";
import { useConsultaApi } from "@/api/consultas";
import type { DatosDepartamento, DepartamentoApi, OpcionesDepartamento } from "@/api/contratos";
import { Carga } from "@/componentes/estructura/skeleton";
import { DetalleDatos } from "@/componentes/modulos/acciones-registro";
import { EstadoVacio } from "@/componentes/modulos/presentacion-compartida";
import { CamposEstructura, validarEstructura } from "@/componentes/organizacion/campos-proceso";
import { DirectorioEstructura, type PropsEditor } from "@/componentes/organizacion/directorio-estructura";
import { useAccesoApi } from "@/contexto/acceso-api";

async function listar(query: string, signal: AbortSignal) {
  const { departamentos, ...pagina } = await api.departamentos(query, signal);
  return { filas: departamentos, ...pagina };
}

export default function DepartamentosPage() {
  const usuario = useAccesoApi()?.usuario;
  if (usuario?.ambito !== "empresarial" || !usuario.permisos.includes("departamentos.consultar") ||
    !usuario.permisos.includes("procesos.consultar") || !usuario.permisos.includes("sedes.consultar")) return null;
  return <DirectorioEstructura<DepartamentoApi> key={usuario.membresiaId} usuario={usuario} tipo="departamentos"
    listar={listar} eliminar={api.eliminarDepartamento} Editor={EditorDepartamento} Detalle={DetalleDepartamento}
    nombre={p => p.nombre} columnas={{
      Nombre: p => <strong>{p.nombre}</strong>, Sede: p => p.sede.denominacion,
      Superior: p => p.padre?.nombre ?? "—", Proceso: p => p.proceso?.nombre ?? "—",
      Responsable: p => p.responsable?.nombre ?? "—", Estado: p => <span className="nero-etiqueta">{p.estado}</span>,
    }} />;
}

function DetalleDepartamento({ id }: { id: string }) {
  const cargar = useCallback((signal: AbortSignal) => api.departamento(id, signal), [id]);
  const { data, error, reintentar } = useConsultaApi(id, cargar);
  if (error) return <div role="alert">{error} <button className="nero-enlace" onClick={reintentar}>Reintentar</button></div>;
  if (!data) return <Carga vista="detalle" etiqueta="Cargando departamento" />;
  const d = data.departamento;
  return <DetalleDatos datos={{
    Nombre: d.nombre, Estado: d.estado, Sede: d.sede.denominacion, Proceso: d.proceso?.nombre,
    Responsable: d.responsable?.nombre, "Departamento superior": d.padre?.nombre,
    Subdepartamentos: String(d.totalHijos), Descripción: d.descripcion || "Sin descripción",
  }} />;
}

function superiores(lista: OpcionesDepartamento["departamentos"], sedeId: string, actual?: string) {
  const porPadre = new Map<string, string[]>();
  for (const d of lista) {
    if (!d.padreId) continue;
    const hijos = porPadre.get(d.padreId) ?? [];
    hijos.push(d.id);
    porPadre.set(d.padreId, hijos);
  }
  const excluir = new Set(actual ? [actual] : []);
  for (const id of excluir) for (const hijo of porPadre.get(id) ?? []) excluir.add(hijo);
  return lista.filter(d => d.sedeId === sedeId && !excluir.has(d.id));
}

type Errores = Partial<Record<keyof DatosDepartamento, string>>;
function EditorDepartamento({ anterior, membresiaId, cerrar }: PropsEditor<DepartamentoApi>) {
  const [valores, cambiar] = useState<DatosDepartamento>({
    nombre: anterior?.nombre ?? "", sedeId: anterior?.sede.id ?? "", estado: anterior?.estado ?? "Activo",
    procesoId: anterior?.proceso?.id ?? null, responsableId: anterior?.responsable?.id ?? null,
    padreId: anterior?.padre?.id ?? null, descripcion: anterior?.descripcion ?? null,
  });
  const { data, error, cargando, reintentar } = useConsultaApi(membresiaId, api.opcionesDepartamento);
  const [errores, validar] = useState<Errores>({});
  const [aviso, informar] = useState("");
  const [guardando, guardar] = useState(false);
  const [obsoleto, bloquear] = useState(false);
  const sedes = data?.sedes.map(s => ({ id: s.id, nombre: s.denominacion })) ?? [];
  function actualizar(cambio: Partial<DatosDepartamento>) {
    if ("sedeId" in cambio) cambio = { ...cambio, padreId: null, procesoId: null };
    cambiar({ ...valores, ...cambio });
    validar({ ...errores, ...Object.fromEntries(Object.keys(cambio).map(k => [k, undefined])) });
  }
  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (guardando || obsoleto || !sedes.length) return;
    const fallos: Errores = validarEstructura(valores, "departamento");
    if (anterior?.conDependencias && anterior.sede.id !== valores.sedeId) {
      fallos.sedeId = "Reasigna los subdepartamentos antes de cambiar de sede.";
    }
    validar(fallos);
    if (Object.keys(fallos).length) return;
    guardar(true);
    informar("");
    try {
      await api.guardarDepartamento(membresiaId, valores, anterior);
      cerrar(anterior ? "Cambios guardados." : "Departamento registrado.");
    } catch (e) {
      if (e instanceof ErrorDepartamento) {
        validar({ [e.campo]: e.message });
        if (e.status === 400) reintentar();
      } else {
        informar(mensajeApi(e));
        bloquear(e instanceof ErrorHttp && [403, 404, 409].includes(e.status));
      }
      guardar(false);
    }
  }
  function selector(campo: "procesoId" | "padreId" | "responsableId", etiqueta: string, opciones: { id: string; nombre: string }[]) {
    const sinSede = campo !== "responsableId" && !valores.sedeId;
    return <div className="nero-campo">
      <label htmlFor={campo}>{etiqueta}</label>
      <select id={campo} value={valores[campo] ?? ""} disabled={sinSede} aria-invalid={!!errores[campo]}
        aria-describedby={errores[campo] ? "error-" + campo : undefined}
        onChange={e => actualizar({ [campo]: e.target.value || null })}>
        <option value="">{sinSede ? "Selecciona primero una sede" : "Sin asignar"}</option>
        {valores[campo] && !opciones.some(o => o.id === valores[campo]) &&
          <option value={valores[campo]} disabled>Referencia no disponible</option>}
        {opciones.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}
      </select>
      {errores[campo] && <small role="alert" className="text-red-700" id={"error-" + campo}>{errores[campo]}</small>}
    </div>;
  }
  return <form className="nero-tarjeta nero-seccion" noValidate onSubmit={enviar} aria-busy={guardando || cargando}>
    <h2>{anterior ? "Editar departamento" : "Nuevo departamento"}</h2>
    {cargando ? <Carga vista="formulario" etiqueta="Cargando opciones" />
      : error ? <div role="alert">{error} <button type="button" className="nero-enlace" onClick={reintentar}>Reintentar</button></div>
      : !data?.sedes.length ? <EstadoVacio texto="Necesitas una sede activa para registrar departamentos." />
      : <fieldset className="nero-form-grid" disabled={guardando || obsoleto}>
        <CamposEstructura valores={valores} sedes={sedes} cambiar={actualizar} errores={errores} descripcionId="descripcion-departamento">
          <div className="nero-campo">
            <label htmlFor="estado-registro">Estado *</label>
            <select id="estado-registro" required value={valores.estado}
              onChange={e => actualizar({ estado: e.target.value === "Activo" ? "Activo" : "Inactivo" })}>
              <option>Activo</option><option>Inactivo</option>
            </select>
          </div>
          {selector("padreId", "Departamento superior", superiores(data.departamentos, valores.sedeId, anterior?.id))}
          {selector("procesoId", "Proceso", data.procesos.filter(p => p.sedeId === valores.sedeId))}
          {selector("responsableId", "Responsable", data.responsables)}
        </CamposEstructura>
      </fieldset>}
    {aviso && <p role="alert" className="nero-error">{aviso}</p>}
    <div className="nero-acciones">
      {!obsoleto && !!sedes.length && <button className="nero-boton" disabled={guardando}>{guardando ? "Guardando…" : "Guardar departamento"}</button>}
      <button className="nero-boton nero-secundario" type="button" disabled={guardando} onClick={() => cerrar("")}>{obsoleto ? "Actualizar listado" : "Cancelar"}</button>
    </div>
  </form>;
}
