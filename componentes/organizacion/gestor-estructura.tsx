"use client";

import { AccionesEntidad } from "@/componentes/modulos/acciones-registro";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { useDemo } from "@/contexto/demostracion";
import { useModulosDemo } from "@/contexto/modulos-demo";
import { funcionesPuesto, nivelesAcceso, permisosVacios, tiposProceso, type PermisosPuesto, type Proceso, type Puesto } from "@/datos-demo/organizacion";
import type { SeccionPuesto } from "./pdf-puesto";
import ImportarPuestos from "./importar-puestos";
import { claveConfiguracionPuestos, escalasRiesgoPuesto, nivelesRiesgoPuesto } from "@/modulos/configuracion-puestos";

type Tipo = "sedes" | "procesos" | "puestos";
const camposBinariosPuesto = [
  { campo: "requiereValidacionPeriodica", etiqueta: "¿Requiere validación periódica?" },
  { campo: "caracteristicasVisibles", etiqueta: "Características visibles para el puesto" },
] as const;

type Formulario = {
  acronimo?: string; localidad?: string; provincia?: string; pais?: string; adjunto?: File;
  id?: string;
  nombre: string;
  sedeId: string;
  direccion: string;
  descripcion: string;
  responsabilidades: string;
  tipo: Proceso["tipo"];
  procesoIds: string[];
  permisos: PermisosPuesto;
  padreId?: string;
  requisitos?: string;
  riesgo?: string;
  revision?: string;
} & Pick<Puesto, "requiereValidacionPeriodica" | "descripcionPuesto" | "otrosDetalles" | "caracteristicasVisibles">;
const textos = {
  sedes: { titulo: "Sedes", nuevo: "Nueva sede", editar: "Editar sede", descripcion: "Registra los centros de trabajo de tu organización." },
  procesos: { titulo: "Procesos", nuevo: "Nuevo proceso", editar: "Editar proceso", descripcion: "Define las actividades y la sede donde se desarrollan." },
  puestos: { titulo: "Puestos y permisos", nuevo: "Nuevo puesto", editar: "Editar puesto", descripcion: "Define responsabilidades, procesos y niveles de acceso por puesto." },
};

export default function GestorEstructura({ tipo }: { tipo: Tipo }) {
  const { empresaActual } = useDemo();
  return <EditorEstructura key={empresaActual + tipo} tipo={tipo} />;
}

function EditorEstructura({ tipo }: { tipo: Tipo }) {
  const { empresas, empresaActual, sedes, procesos, puestos, usuarios, guardarSede, guardarProceso, guardarPuesto } = useDemo();
  const { registros: registrosModulos, configuraciones } = useModulosDemo();
  const organizacion = tipo === "puestos" ? empresas.find((empresa) => empresa.id === empresaActual) : undefined;
  const sedesEmpresa = sedes.filter((item) => item.empresaId === empresaActual);
  const procesosEmpresa = procesos.filter((item) => item.empresaId === empresaActual);
  const puestosEmpresa = puestos.filter((item) => item.empresaId === empresaActual);
  const registros = tipo === "sedes" ? sedesEmpresa : tipo === "procesos" ? procesosEmpresa : puestosEmpresa;
  const [busqueda, setBusqueda] = useState("");
  const [formulario, setFormulario] = useState<Formulario | null>(null);
  const [detallePuestoId, setDetallePuestoId] = useState<string | null>(null);
  const [vistaImportar, setVistaImportar] = useState(false);
  const [errorPdf, setErrorPdf] = useState("");
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [filtroPermisos, setFiltroPermisos] = useState("");
  const encabezado = useRef<HTMLHeadingElement>(null);
  const texto = textos[tipo];
  const visibles = registros.filter((item) => (tipo === "sedes" ? Object.values(item).filter(v => typeof v === "string").join(" ") : item.nombre).toLocaleLowerCase().includes(busqueda.trim().toLocaleLowerCase()));
  const puestoSeleccionado = tipo === "puestos" ? puestosEmpresa.find((puesto) => puesto.id === detallePuestoId) : undefined;
  const escalaRiesgo = nivelesRiesgoPuesto(configuraciones[empresaActual + ":" + claveConfiguracionPuestos]);
  const riesgosDisponibles = ["Sin evaluar", ...escalasRiesgoPuesto[escalaRiesgo]];
  const riesgoFueraEscala = !!formulario?.riesgo && !riesgosDisponibles.includes(formulario.riesgo);
  const riesgoHistorico = puestosEmpresa.find(puesto => puesto.id === formulario?.id)?.riesgo;

  function seccionesPuesto(puesto: Puesto): SeccionPuesto[] {
    return [
      { titulo: "Identificación", campos: [
        ["Nombre del puesto", puesto.nombre],
        ["Sede", sedesEmpresa.find((sede) => sede.id === puesto.sedeId)?.nombre || ""],
        ["Procesos en los que participa", procesosEmpresa.filter((proceso) => puesto.procesoIds.includes(proceso.id)).map((proceso) => proceso.nombre).join("\n")],
      ] },
      { titulo: "Descripción y características", campos: [
        ["Descripción del puesto", puesto.descripcionPuesto || ""],
        ["Otros detalles y características del puesto", puesto.otrosDetalles || ""],
        ...camposBinariosPuesto.map(({ campo, etiqueta }): [string, string] => {
          const valor = puesto[campo];
          return [etiqueta, valor === undefined ? "" : valor ? "Sí" : "No"];
        }),
      ] },
      { titulo: "Funciones y seguimiento", campos: [
        ["Funciones y responsabilidades", puesto.responsabilidades],
        ["Requisitos y competencias", puesto.requisitos || ""],
        ["Riesgo del puesto", puesto.riesgo || ""],
        ["Próxima revisión", puesto.revision || ""],
      ] },
    ].map(({ titulo, campos }): SeccionPuesto => ({
      titulo,
      campos: campos.map(([etiqueta, valor]) => [etiqueta, valor.trim() ? valor : "Sin registrar"]),
    }));
  }

  async function descargarPuesto(id: string) {
    const puesto = puestosEmpresa.find((item) => item.id === id);
    if (!puesto) return;
    setErrorPdf("");
    try {
      const { descargarPdfPuesto } = await import("./pdf-puesto");
      const permisos = funcionesPuesto.map(({ id, nombre }) => `${nombre}: ${puesto.permisos[id] || "Sin acceso"}`);
      descargarPdfPuesto(puesto.nombre, [
        ...seccionesPuesto(puesto),
        { titulo: "Permisos", campos: [["Niveles de acceso propuestos", permisos.join("\n")]] },
      ]);
    } catch {
      setErrorPdf("No se pudo descargar el PDF. Intenta nuevamente.");
    }
  }


  function abrir(id?: string) {
    const sede = tipo === "sedes" ? sedesEmpresa.find((item) => item.id === id) : undefined;
    const proceso = tipo === "procesos" ? procesosEmpresa.find((item) => item.id === id) : undefined;
    const puesto = tipo === "puestos" ? puestosEmpresa.find((item) => item.id === id) : undefined;
    setFormulario({
      acronimo: sede?.acronimo || "", localidad: sede?.localidad || "", provincia: sede?.provincia || "", pais: sede?.pais || "", adjunto: proceso?.adjunto,
      id, nombre: sede?.nombre || proceso?.nombre || puesto?.nombre || "",
      sedeId: proceso?.sedeId || puesto?.sedeId || "", direccion: sede?.direccion || "",
      descripcion: proceso?.descripcion || "", responsabilidades: puesto?.responsabilidades || "",
      tipo: proceso?.tipo || "Operativo", procesoIds: puesto?.procesoIds || [],
      permisos: { ...permisosVacios, ...puesto?.permisos }, padreId: proceso?.padreId || "",
      requisitos: puesto?.requisitos || "", riesgo: puesto?.riesgo || "Sin evaluar", revision: puesto?.revision || "",
      requiereValidacionPeriodica: puesto?.requiereValidacionPeriodica ?? false,
      descripcionPuesto: puesto?.descripcionPuesto ?? "",
      otrosDetalles: puesto?.otrosDetalles ?? "",
      caracteristicasVisibles: puesto?.caracteristicasVisibles ?? false,
    });
    setError("");
    setMensaje("");
  }

  function cambiar<K extends keyof Formulario>(campo: K, valor: Formulario[K]) {
    setFormulario((actual) => actual ? { ...actual, [campo]: valor } : actual);
    setError("");
  }

  function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!formulario) return;
    if (tipo === "puestos" && riesgoFueraEscala && formulario.riesgo !== riesgoHistorico) {
      setError("Selecciona un riesgo de la escala actual. Solo se puede conservar un valor fuera de escala si ya estaba guardado en este puesto."); return;
    }
    const { id, nombre, direccion, sedeId, descripcion, responsabilidades, procesoIds, permisos } = formulario;
    const anterior = procesosEmpresa.find(p => p.id === id);
    if (tipo === "procesos" && anterior && anterior.sedeId !== sedeId && registrosModulos.some(r => r.valores.proceso === id && r.valores.sede && r.valores.sede !== sedeId)) {
      setError("Este proceso tiene registros de módulos vinculados a su sede actual. Reasígnalos antes de cambiar la sede."); return;
    }
    const resultado = tipo === "sedes" ? guardarSede({ id, nombre, direccion, acronimo: formulario.acronimo, localidad: formulario.localidad, provincia: formulario.provincia, pais: formulario.pais })
      : tipo === "procesos" ? guardarProceso({ id, nombre, sedeId, tipo: formulario.tipo, descripcion, padreId: formulario.padreId, adjunto: formulario.adjunto })
      : guardarPuesto({
        id, nombre, sedeId, responsabilidades, procesoIds, permisos,
        requisitos: formulario.requisitos, riesgo: formulario.riesgo, revision: formulario.revision,
        requiereValidacionPeriodica: formulario.requiereValidacionPeriodica,
        descripcionPuesto: formulario.descripcionPuesto,
        otrosDetalles: formulario.otrosDetalles,
        caracteristicasVisibles: formulario.caracteristicasVisibles,
      });
    if (resultado.error) { setError(resultado.error); return; }
    setFormulario(null);
    setBusqueda("");
    setMensaje(`${nombre.trim()}: ${id ? "cambios guardados" : "registro creado"} en la demostración.`);
    encabezado.current?.focus();
  }

  return <main>
    <div className="nero-titulo"><div><p className="nero-sobretitulo">{tipo === "puestos" ? "Personas" : "Organización"}</p><h1 ref={encabezado} tabIndex={-1}>{texto.titulo}</h1><p>{texto.descripcion}</p></div>{!vistaImportar && !formulario && !puestoSeleccionado && (tipo === "sedes" || sedesEmpresa.length > 0) && <button className="nero-boton" onClick={() => abrir()}>{texto.nuevo}</button>}</div>
    {mensaje && <p role="status" className="nero-exito">{mensaje}</p>}
    {puestoSeleccionado ? (
      <section className="nero-tarjeta nero-seccion" aria-labelledby="titulo-detalle-puesto">
        <div className="nero-seccion-cabecera">
          <h2 id="titulo-detalle-puesto">Detalles del puesto</h2>
          <button className="nero-boton nero-secundario" type="button" onClick={() => {
            setDetallePuestoId(null);
            encabezado.current?.focus();
          }}>Volver</button>
        </div>
        <dl className="nero-detalle-grid">
          {seccionesPuesto(puestoSeleccionado).flatMap(({ campos }) => campos).map(([etiqueta, valor]) => (
            <div key={etiqueta}><dt>{etiqueta}</dt><dd>{valor}</dd></div>
          ))}
        </dl>
        <h3 id="titulo-permisos-puesto">Niveles de acceso propuestos</h3>
        <div className="nero-tabla">
          <table aria-labelledby="titulo-permisos-puesto">
            <thead><tr><th scope="col">Apartado</th><th scope="col">Nivel de acceso</th></tr></thead>
            <tbody>
              {funcionesPuesto.map(({ id, nombre }) => (
                <tr key={id}><td>{nombre}</td><td>{puestoSeleccionado.permisos[id] || "Sin acceso"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    ) : formulario ? <form className="nero-tarjeta nero-seccion" onSubmit={guardar}>
      <h2>{formulario.id ? texto.editar : texto.nuevo}</h2>
      <div className="nero-form-grid">
        <div className="nero-campo"><label htmlFor="nombre-registro">{tipo === "puestos" ? "Nombre del puesto" : tipo === "sedes" ? "Denominación" : "Nombre"} *</label><input id="nombre-registro" value={formulario.nombre} onChange={(event) => cambiar("nombre", event.target.value)} required maxLength={120} autoFocus /></div>
        {organizacion && (
          <div className="nero-campo">
            <label htmlFor="organizacion-puesto">Organización</label>
            <select id="organizacion-puesto" value={organizacion.id} disabled>
              <option value={organizacion.id}>{organizacion.nombreComercial || organizacion.razonSocial}</option>
            </select>
          </div>
        )}
        {tipo === "sedes" ? <div className="nero-campo"><label htmlFor="direccion-sede">Dirección</label><input id="direccion-sede" value={formulario.direccion} onChange={(event) => cambiar("direccion", event.target.value)} maxLength={250} /></div>
          : <div className="nero-campo"><label htmlFor="sede-registro">Sede *</label><select id="sede-registro" value={formulario.sedeId} required onChange={(event) => { cambiar("sedeId", event.target.value); cambiar("procesoIds", []); if (tipo !== "procesos") cambiar("padreId", ""); }}><option value="">Selecciona una sede</option>{sedesEmpresa.map((sede) => <option key={sede.id} value={sede.id}>{sede.nombre}</option>)}</select></div>}
        {tipo === "sedes" && ([['acronimo', 'Acrónimo'], ['localidad', 'Localidad'], ['provincia', 'Provincia'], ['pais', 'País']] as const).map(([campo, etiqueta]) => <div className="nero-campo" key={campo}><label htmlFor={"sede-" + campo}>{etiqueta}</label><input id={"sede-" + campo} maxLength={120} value={formulario[campo] || ""} onChange={e => cambiar(campo, e.target.value)} /></div>)}
        {tipo === "procesos" && <>
          <div className="nero-campo"><label htmlFor="adjunto-proceso">Adjunto</label><input id="adjunto-proceso" type="file" onChange={e => { const archivo = e.target.files?.[0]; if (archivo && archivo.size > 10 * 1024 * 1024) { setError("El adjunto no puede superar 10 MB."); e.target.value = ""; return; } if (archivo) cambiar("adjunto", archivo); }} /><small>Archivo demo local, máximo 10 MB. Se conserva en este navegador.</small>{formulario.adjunto && <p>{formulario.adjunto.name} <button type="button" className="nero-enlace" onClick={() => cambiar("adjunto", undefined)}>Quitar adjunto</button></p>}</div>
          <div className="nero-campo"><label htmlFor="tipo-proceso">Tipo de proceso *</label><select id="tipo-proceso" value={formulario.tipo} onChange={(event) => cambiar("tipo", event.target.value as Proceso["tipo"])}>{tiposProceso.map((item) => <option key={item}>{item}</option>)}</select></div>
          <div className="nero-campo nero-ancho-completo"><label htmlFor="descripcion-proceso">Descripción</label><textarea id="descripcion-proceso" value={formulario.descripcion} onChange={(event) => cambiar("descripcion", event.target.value)} rows={3} maxLength={2000} /></div>
        </>}
        {tipo === "puestos" && <>
          {camposBinariosPuesto.map(({ campo, etiqueta }) => (
            <fieldset className="nero-opciones" key={campo}>
              <legend>{etiqueta}</legend>
              <label><input type="radio" name={campo} value="si" checked={formulario[campo] === true} onChange={() => cambiar(campo, true)} />Sí</label>
              <label><input type="radio" name={campo} value="no" checked={formulario[campo] === false} onChange={() => cambiar(campo, false)} />No</label>
            </fieldset>
          ))}
          <div className="nero-campo">
            <label htmlFor="descripcion-puesto">Descripción del puesto</label>
            <textarea id="descripcion-puesto" rows={3} value={formulario.descripcionPuesto} onChange={(event) => cambiar("descripcionPuesto", event.target.value)} />
          </div>
          <div className="nero-campo">
            <label htmlFor="otros-detalles-puesto">Otros detalles y características del puesto</label>
            <textarea id="otros-detalles-puesto" rows={3} value={formulario.otrosDetalles} onChange={(event) => cambiar("otrosDetalles", event.target.value)} />
          </div>
          <div className="nero-campo"><label htmlFor="puesto-requisitos">Requisitos y competencias</label><textarea id="puesto-requisitos" value={formulario.requisitos} onChange={e => cambiar("requisitos", e.target.value)} /></div>
          <div className="nero-campo"><label htmlFor="puesto-riesgo">Riesgo del puesto</label><select id="puesto-riesgo" value={formulario.riesgo} aria-describedby={riesgoFueraEscala ? "riesgo-historico-aviso" : undefined} onChange={e => cambiar("riesgo", e.target.value)}>{riesgosDisponibles.map(r => <option key={r}>{r}</option>)}{riesgoFueraEscala && <option value={formulario.riesgo}>{formulario.riesgo} (fuera de la escala actual)</option>}</select>{riesgoFueraEscala && <p id="riesgo-historico-aviso" className="nero-demo" role="status">{formulario.riesgo === riesgoHistorico ? `El valor histórico «${formulario.riesgo}» no pertenece a la escala actual de ${escalaRiesgo} niveles. Se conservará al guardar, salvo que elijas otro nivel.` : "La selección no pertenece a la escala actual. Elige un nivel válido antes de guardar."}</p>}</div>
          <div className="nero-campo"><label htmlFor="puesto-revision">Próxima revisión</label><input id="puesto-revision" type="date" value={formulario.revision} onChange={e => cambiar("revision", e.target.value)} /></div>
          <div className="nero-campo nero-ancho-completo"><label htmlFor="responsabilidades-puesto">Funciones y responsabilidades</label><textarea id="responsabilidades-puesto" value={formulario.responsabilidades} onChange={(event) => cambiar("responsabilidades", event.target.value)} rows={3} maxLength={2000} /></div>
          <fieldset className="nero-ancho-completo nero-opciones"><legend>Procesos en los que participa</legend>
            {procesosEmpresa.filter((proceso) => proceso.sedeId === formulario.sedeId).map((proceso) => <label key={proceso.id}><input type="checkbox" checked={formulario.procesoIds.includes(proceso.id)} onChange={(event) => cambiar("procesoIds", event.target.checked ? [...formulario.procesoIds, proceso.id] : formulario.procesoIds.filter((id) => id !== proceso.id))} />{proceso.nombre}</label>)}
            {!procesosEmpresa.some((proceso) => proceso.sedeId === formulario.sedeId) && <p className="nero-texto-secundario">{formulario.sedeId ? "Esta sede aún no tiene procesos. Puedes vincularlos después." : "Selecciona una sede para ver sus procesos."}</p>}
          </fieldset>
          <fieldset className="nero-ancho-completo"><legend>Niveles de acceso propuestos</legend>
            <p className="nero-demo">Matriz por apartado. Define el acceso propuesto; no constituye autorización del servidor.</p>
            <div className="nero-campo"><label htmlFor="filtro-permisos">Buscar permiso o módulo</label><input id="filtro-permisos" type="search" value={filtroPermisos} onChange={e => setFiltroPermisos(e.target.value)} /></div>
            <div className="nero-permisos-grid">{funcionesPuesto.filter(f => f.nombre.toLowerCase().includes(filtroPermisos.toLowerCase())).map((funcion) => <div className="nero-campo" key={funcion.id}><label htmlFor={`permiso-${funcion.id}`}>{funcion.nombre}</label><select id={`permiso-${funcion.id}`} value={formulario.permisos[funcion.id] || "Sin acceso"} onChange={(event) => cambiar("permisos", { ...formulario.permisos, [funcion.id]: event.target.value as PermisosPuesto[typeof funcion.id] })}>{nivelesAcceso.map((nivel) => <option key={nivel}>{nivel}</option>)}</select></div>)}</div>
          </fieldset>
        </>}
      </div>
      {error && <p className="nero-error" role="alert">{error}</p>}
      <div className="nero-acciones"><button className="nero-boton" type="submit">Guardar {tipo === "sedes" ? "sede" : tipo === "procesos" ? "proceso" : "puesto"}</button><button className="nero-boton nero-secundario" type="button" onClick={() => { setFormulario(null); encabezado.current?.focus(); }}>Cancelar</button></div>
    </form> : vistaImportar && organizacion ? (
      <ImportarPuestos empresa={organizacion} cerrar={() => {
        setVistaImportar(false);
        encabezado.current?.focus();
      }} completado={(cantidad) => {
        setVistaImportar(false);
        setBusqueda("");
        setMensaje(cantidad === 1 ? "Se importó 1 puesto en la demostración." : `Se importaron ${cantidad} puestos en la demostración.`);
        encabezado.current?.focus();
      }} />
    ) : <section className="nero-tarjeta" aria-label={`Listado de ${texto.titulo.toLowerCase()}`}>
      {organizacion && <button className="nero-boton nero-secundario mb-4" type="button" onClick={() => {
        setMensaje("");
        setVistaImportar(true);
        encabezado.current?.focus();
      }}>Importar puestos</button>}
      {tipo === "puestos" && errorPdf && <p className="nero-error" role="alert">{errorPdf}</p>}
      <div className="nero-filtros"><div><label htmlFor="buscar-registro">Buscar por nombre</label><input id="buscar-registro" type="search" value={busqueda} onChange={(event) => setBusqueda(event.target.value)} placeholder={`Buscar ${tipo}`} /></div><span className="nero-texto-secundario">{visibles.length} registros</span></div>
      {tipo !== "sedes" && !sedesEmpresa.length && <p className="nero-demo">Primero debes <Link className="nero-enlace" href="/gestion/organizacion/sedes">registrar una sede</Link>.</p>}
      <div className="nero-tabla"><table><caption className="sr-only">{texto.titulo} de la empresa actual</caption><thead><tr><th scope="col">{tipo === "sedes" ? "Denominación" : "Nombre"}</th><th scope="col">{tipo === "sedes" ? "Dirección" : "Sede"}</th><th scope="col">{tipo === "sedes" ? "Procesos" : tipo === "procesos" ? "Tipo" : "Personas"}</th><th scope="col">Acciones</th></tr></thead><tbody>
        {visibles.map((registro) => <tr key={registro.id}>
          <td><strong>{registro.nombre}</strong>{"responsabilidades" in registro && <small>{registro.responsabilidades || "Sin responsabilidades registradas"}</small>}</td>
          <td>{"direccion" in registro ? registro.direccion || "Sin dirección" : sedesEmpresa.find((sede) => sede.id === registro.sedeId)?.nombre}</td>
          <td>{tipo === "sedes" ? procesosEmpresa.filter((proceso) => proceso.sedeId === registro.id).length : "tipo" in registro ? registro.tipo : usuarios.filter((usuario) => usuario.empresaId === empresaActual && usuario.puestoId === registro.id).length}</td>
          <td>
            <AccionesEntidad tipo={tipo} registro={registro} editar={() => abrir(registro.id)} />
            {tipo === "puestos" && <button className="nero-enlace mt-2" type="button" onClick={() => setDetallePuestoId(registro.id)}>Ficha del puesto</button>}
            {tipo === "puestos" && <button className="nero-enlace mt-2" type="button" aria-label={`Descargar PDF de ${registro.nombre}`} onClick={() => descargarPuesto(registro.id)}>Descargar PDF</button>}
          </td>
        </tr>)}
      </tbody></table></div>
      {!visibles.length && <div className="nero-vacio"><p>{busqueda ? "No se encontraron coincidencias." : `Todavía no hay ${tipo} registrados.`}</p>{busqueda && <button className="nero-enlace" onClick={() => setBusqueda("")}>Limpiar búsqueda</button>}</div>}
    </section>}
  </main>;
}
