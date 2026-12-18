"use client";

import { useCallback, useState, type FormEvent } from "react";
import { api, ErrorActivo, ErrorHttp, mensajeApi } from "@/api/cliente";
import { useConsultaApi } from "@/api/consultas";
import type { DatosActivo, ActivoApi } from "@/api/contratos";
import { Carga } from "@/componentes/estructura/skeleton";
import { DetalleDatos } from "@/componentes/modulos/acciones-registro";
import { CamposRegistro } from "@/componentes/modulos/campos-registro";
import { camposActivo } from "@/modulos/campos-activo";
import { DirectorioEstructura, type PropsEditor } from "@/componentes/organizacion/directorio-estructura";
import { useAccesoApi } from "@/contexto/acceso-api";

async function listar(query: string, signal: AbortSignal) {
  const { activos, ...pagina } = await api.activos(query, signal);
  return { filas: activos, ...pagina };
}

export default function ActivosPage() {
  const usuario = useAccesoApi()?.usuario;
  if (usuario?.ambito !== "empresarial" || !usuario.permisos.includes("activos.consultar") ||
    !usuario.permisos.includes("sedes.consultar")) return null;
  return <DirectorioEstructura<ActivoApi> key={usuario.membresiaId} usuario={usuario} tipo="activos"
    listar={listar} eliminar={api.eliminarActivo} Editor={EditorActivo} Detalle={DetalleActivo}
    nombre={p => p.nombre} columnas={{
      Nombre: a => <strong>{a.nombre}</strong>, "Acrónimo / ID": a => a.codigo || "—",
      "Tipo de activo": a => a.tipo || "—", Sede: a => a.sede?.denominacion ?? "—",
      "Puesto propietario": a => a.puestoPropietario?.nombre ?? "—", Responsable: a => a.responsable?.nombre ?? "—",
      Estado: a => <span className="nero-etiqueta">{a.estado}</span>,
    }} />;
}

function DetalleActivo({ id }: { id: string }) {
  const cargar = useCallback((signal: AbortSignal) => api.activo(id, signal), [id]);
  const { data, error, reintentar } = useConsultaApi(id, cargar);
  if (error) return <div role="alert">{error} <button className="nero-enlace" onClick={reintentar}>Reintentar</button></div>;
  if (!data) return <Carga vista="detalle" etiqueta="Cargando activo" />;
  const d = data.activo;
  return <DetalleDatos datos={{
    Nombre: d.nombre, Estado: d.estado, "Acrónimo / ID": d.codigo ?? "—", Sede: d.sede?.denominacion ?? "—",
    "Tipo de activo": d.tipo ?? "—", Clasificación: d.clasificacion ?? "—",
    Responsable: d.responsable?.nombre ?? "—", "Puesto propietario": d.puestoPropietario?.nombre ?? "—",
    "Detalle de la ubicación": d.descripcion ?? "—", "Configuración del activo": d.configuracionActivo ?? "—",
  }} />;
}

const camposRelacion: Partial<Record<keyof DatosActivo, string>> = { sedeId: "sede", responsableId: "responsable", puestoPropietarioId: "puestoPropietario" };
function EditorActivo({ anterior, membresiaId, cerrar }: PropsEditor<ActivoApi>) {
  const [nombre, nombrar] = useState(anterior?.nombre ?? "");
  const [estado, seleccionar] = useState<DatosActivo["estado"]>(anterior?.estado ?? "Activo");
  const [valores, cambiar] = useState<Record<string, string>>({
    sede: anterior?.sede?.id ?? "", codigo: anterior?.codigo ?? "", tipo: anterior?.tipo ?? "",
    responsable: anterior?.responsable?.id ?? "", puestoPropietario: anterior?.puestoPropietario?.id ?? "",
    clasificacion: anterior?.clasificacion ?? "", descripcion: anterior?.descripcion ?? "",
    configuracionActivo: anterior?.configuracionActivo ?? "",
  });
  const { data, error, cargando, reintentar } = useConsultaApi(membresiaId, api.opcionesActivo);
  const [errores, validar] = useState<Record<string, string>>({});
  const [aviso, informar] = useState("");
  const [guardando, guardar] = useState(false);
  const [obsoleto, bloquear] = useState(false);
  const sedes = data?.sedes.map(s => ({ id: s.id, nombre: s.denominacion })) ?? [];
  const relaciones: Record<string, { id: string; nombre: string }[]> = {
    sede: sedes, responsable: data?.responsables ?? [], puestoPropietario: data?.puestos ?? [],
  };
  async function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (guardando || obsoleto || !data) return;
    const fallos: Record<string, string> = {};
    if (!nombre.trim()) fallos.nombre = "Escribe el nombre del activo.";
    else if (/\p{Cc}/u.test(nombre) || nombre.length > 160) fallos.nombre = "Usa hasta 160 caracteres sin caracteres de control.";
    if (/\p{Cc}/u.test(valores.codigo)) fallos.codigo = "El acrónimo no admite caracteres de control.";
    for (const [campo, opciones] of Object.entries(relaciones)) {
      if (valores[campo] && !opciones.some(o => o.id === valores[campo])) fallos[campo] = "Vínculo no disponible. Elige otra opción o quita la selección.";
    }
    validar(fallos);
    if (Object.keys(fallos).length) return;
    guardar(true);
    informar("");
    try {
      await api.guardarActivo(membresiaId, {
        nombre: nombre.trim(), estado, sedeId: valores.sede || null, codigo: valores.codigo.trim() || null,
        tipo: valores.tipo || null, clasificacion: valores.clasificacion || null, descripcion: valores.descripcion || null,
        puestoPropietarioId: valores.puestoPropietario || null, responsableId: valores.responsable || null,
        configuracionActivo: valores.configuracionActivo || null,
      }, anterior);
      cerrar(anterior ? "Cambios guardados." : "Activo registrado.");
    } catch (e) {
      if (e instanceof ErrorActivo) {
        const campo = e.campo;
        validar({ [camposRelacion[campo] ?? campo]: e.message });
        if (e.status === 400) reintentar();
      } else {
        informar(mensajeApi(e));
        bloquear(e instanceof ErrorHttp && [403, 404, 409].includes(e.status));
      }
      guardar(false);
    }
  }
  return <form className="nero-tarjeta nero-seccion" noValidate onSubmit={enviar} aria-busy={guardando || cargando}>
    <h2>{anterior ? "Editar activo" : "Nuevo activo"}</h2>
    {cargando ? <Carga vista="formulario" etiqueta="Cargando opciones" />
      : error ? <div role="alert">{error} <button type="button" className="nero-enlace" onClick={reintentar}>Reintentar</button></div>
      : data && <fieldset disabled={guardando || obsoleto}>
        <div className="nero-form-grid mb-4">
          <div className="nero-campo">
            <label htmlFor="nombre-modulo">Nombre o título *</label>
            <input id="nombre-modulo" required autoFocus maxLength={160} value={nombre} aria-invalid={!!errores.nombre}
              aria-describedby={errores.nombre ? "error-nombre" : undefined}
              onChange={e => { nombrar(e.target.value); validar({ ...errores, nombre: "" }); }} />
            {errores.nombre && <small id="error-nombre" role="alert" className="text-red-700">{errores.nombre}</small>}
          </div>
          <div className="nero-campo">
            <label htmlFor="estado-registro">Estado *</label>
            <select id="estado-registro" required value={estado}
              onChange={e => seleccionar(e.target.value === "Activo" ? "Activo" : "Inactivo")}>
              <option>Activo</option><option>Inactivo</option>
            </select>
          </div>
        </div>
        <CamposRegistro campos={camposActivo} valores={valores} errores={errores}
          cambiar={(campo, valor) => { cambiar({ ...valores, [campo]: valor }); validar({ ...errores, [campo]: "" }); }}
          opcionesCampo={campo => {
            const opciones = relaciones[campo.id] ?? campo.opciones?.map(nombre => ({ id: nombre, nombre })) ?? [];
            const valor = valores[campo.id];
            return campo.referencia && valor && !opciones.some(o => o.id === valor)
              ? [{ id: valor, nombre: "Vínculo no disponible" }, ...opciones] : opciones;
          }}
          sinOpciones={ref => ref === "puestos" ? "No hay puestos disponibles en esta empresa." :
            ref === "sedes" ? "No hay sedes disponibles." : "No hay responsables disponibles."} />
        <div className="nero-campo mt-4">
          <label htmlFor="agrupacion-activo">Agrupación de la sede seleccionada</label>
          <select id="agrupacion-activo" disabled><option>No hay catálogo de agrupaciones de sedes</option></select>
        </div>
      </fieldset>}
    {aviso && <p role="alert" className="nero-error">{aviso}</p>}
    <div className="nero-acciones">
      {!obsoleto && data && <button className="nero-boton" disabled={guardando}>{guardando ? "Guardando…" : "Guardar activo"}</button>}
      <button className="nero-boton nero-secundario" type="button" disabled={guardando} onClick={() => cerrar("")}>{obsoleto ? "Actualizar listado" : "Cancelar"}</button>
    </div>
  </form>;
}
