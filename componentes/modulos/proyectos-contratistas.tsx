"use client";

import Link from "next/link";
import { EncabezadoApartado, IndicadoresApartado, BarraFiltros, TablaResponsiva, TarjetaRegistro, EstadoVacio, Paginacion, paginaVisible, cantidad, datosAdjuntos, ResumenAdjuntos } from "./presentacion-compartida";
import { useFormatoFechas } from "./formato-fechas";
import { useId, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useDemo } from "@/contexto/demostracion";
import { useModulosDemo, type Registro, type Valores } from "@/contexto/modulos-demo";
import { seccionesProyectosContratistas, columnasResumen, celdaCsv } from "@/modulos/proyectos-contratistas";
import { AccionesRegistro, DetalleDatos, ModalRegistro } from "./acciones-registro";
import { FormularioRegistro, descargar } from "./pantalla-modulo";
import { SelectorBuscable } from "./selector-buscable";
import { ArchivosDemo } from "./archivos-demo";
import { FiltrosDocumentales, type FiltroDocumental } from "./documentacion-compartida";
import { estadoVigencia } from "@/modulos/vigencia-documental";
import { useFechaActual } from "./fecha-actual";
import { catalogoTrabajadores, resumenTrabajador } from "@/modulos/trabajadores-contratistas";

const claveProyecto = "gosst-proyectos/proyectos";
const documentos = ["iperc", "plan-emergencia", "pets"];
export default function ProyectosContratistas({ seccion }: { seccion: string }) {
  const { registros, guardar, eliminar, motivoNoEliminar } = useModulosDemo();
  const { usuarios, usuarioActual, empresaActual, puestos, empresas } = useDemo();
  const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
  const permisos = puestos.find(p => p.id === usuario?.puestoId && p.empresaId === empresaActual)?.permisos;
  const nivel = permisos?.["gosst-proyectos/" + seccion] ?? permisos?.["gosst-proyectos"];
  const editar = usuario?.rol === "Administrador" || (usuario?.rol === "Operador" && ["Edición", "Revisión", "Aprobación"].includes(nivel || ""));
  const proyectos = registros.filter(r => r.clave === claveProyecto && !r.archivado);
  const parametros = useSearchParams();
  const [proyectoId, setProyectoId] = useState(parametros.get("proyecto") || "");
  const proyecto = proyectos.find(p => p.id === proyectoId);
  const [modal, setModal] = useState<"nuevo" | "editar" | "sst" | "asignar" | "resumen" | "consolidado" | "documento" | null>(null);
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [buscarProyecto, setBuscarProyecto] = useState("");
  const [estadoProyecto, setEstadoProyecto] = useState("");
  const [paginaProyectos, setPaginaProyectos] = useState(1);
  const [paginaDocumentos, setPaginaDocumentos] = useState(1);
  const [pagina, setPagina] = useState(1);
  const id = useId();
  const personas = catalogoTrabajadores(registros, usuarios, empresaActual);
  const asignados = personas.filter(u => proyecto?.valores.trabajadores?.split("|").includes(u.id));
  const [filtro, setFiltro] = useState<FiltroDocumental>({ busqueda: "", evaluacion: "", vigencia: "" });
  const hoy = useFechaActual();
  const fechaVisible = useFormatoFechas();
  const nombreEmpresa = empresas.find(e => e.id === empresaActual)?.razonSocial || empresaActual;
  function abrir(vista: typeof modal) { setError(""); setMensaje(""); setSeleccion(proyecto?.valores.trabajadores?.split("|").filter(Boolean) || []); setModal(vista); }
  function actualizar(valores: Valores) {
    if (!proyecto || !editar) return;
    const resultado = guardar(claveProyecto, { ...proyecto, valores: { ...proyecto.valores, ...valores } });
    if (resultado.error) setError(resultado.error); else { setModal(null); setMensaje("Cambios guardados en la demostración."); }
  }
  function fila(persona: typeof personas[number]) {
    return resumenTrabajador(persona, registros, nombreEmpresa, puestos.find(p => p.id === persona.valores.puesto && p.empresaId === empresaActual)?.nombre || "Sin puesto", hoy);
  }
  const personasVisibles = asignados.filter(u => fila(u).slice(3, 8).join(" ").toLocaleLowerCase().includes(busqueda.toLocaleLowerCase()));
  const documentosDelProyecto = registros.filter(r => r.valores.proyecto === proyecto?.id && r.clave === "gosst-proyectos/" + seccion && !r.archivado);
  const documentosProyecto = documentosDelProyecto.filter(r => (r.nombre + " " + r.valores.codigo + " " + (r.valores.observacion || "")).toLocaleLowerCase().includes(filtro.busqueda.toLocaleLowerCase()) && (!filtro.evaluacion || r.estado === filtro.evaluacion) && (!filtro.vigencia || estadoVigencia(r.valores.inicioVigencia, r.valores.finVigencia, hoy) === filtro.vigencia));

  const titulo = seccionesProyectosContratistas.find(s => s.id === seccion)?.titulo || "";
  const visibles = proyectos.filter(p => (p.valores.codigo + " " + p.nombre).toLocaleLowerCase().includes(buscarProyecto.trim().toLocaleLowerCase()) && (!estadoProyecto || p.estado === estadoProyecto));
  const trabajadoresUnicos = new Set(proyectos.flatMap(p => (p.valores.trabajadores || "").split("|").filter(id => personas.some(t => t.id === id)))).size;
  const paginaLista = paginaVisible(paginaProyectos, visibles.length);
  const paginaDocs = paginaVisible(paginaDocumentos, documentosProyecto.length);
  const paginaResumen = paginaVisible(pagina, personasVisibles.length);
  function detalleRegistro(r: Registro) {
    const valores = Object.fromEntries(Object.entries(r.valores).map(([campo, valor]) =>
      [campo, /^(fecha|inicioVigencia|finVigencia)/.test(campo) ? fechaVisible(valor) : valor]));
    return <DetalleDatos datos={{
      Nombre: r.nombre, Estado: r.estado, ...valores,
      Archivos: datosAdjuntos(r.archivos, indice => r.clave === claveProyecto ? "Adjunto" : indice < Number(r.valores.cantidadEvidencias ?? r.archivos.length) ? "Evidencia" : "Procedimiento IPERC"),
      Historial: r.historial.map(h => ({ ...h, fecha: fechaVisible(h.fecha) })),
      Versiones: r.versiones?.map(v => ({ ...v, fecha: fechaVisible(v.fecha), valores: Object.fromEntries(Object.entries(v.valores).map(([campo, valor]) => [campo, /^(fecha|inicioVigencia|finVigencia)/.test(campo) ? fechaVisible(valor) : valor])) })),
    }} />;
  }
  function acciones(r: Registro) {
    return <AccionesRegistro nombre={r.nombre} detalle={detalleRegistro(r)}
      motivoBloqueo={motivoNoEliminar(r.id)}
      editar={r.clave === claveProyecto && editar ? () => { setProyectoId(r.id); abrir("editar"); } : undefined}
      eliminar={usuario?.rol === "Administrador" ? () => eliminar(r.id) : undefined} />;
  }
  return <main className="nero-contenido space-y-4">
    <EncabezadoApartado titulo={titulo}
      descripcion={seccion === "proyectos" ? "Gestiona proyectos, responsables y asignaciones de tu empresa." : seccion === "trabajadores" ? "Consulta asignaciones y documentación por proyecto." : "Registra evidencias y consulta sus evaluaciones por proyecto."}
      acciones={<>
        {editar && seccion === "proyectos" && <button className="nero-boton" onClick={() => abrir("nuevo")}>Nuevo proyecto</button>}
        {editar && proyecto && documentos.includes(seccion) && <button className="nero-boton" onClick={() => abrir("documento")}>Registrar documento</button>}
      </>} />
    {mensaje && <p role="status">{mensaje}</p>}
    {seccion === "proyectos" ? <>
      <IndicadoresApartado indicadores={[
        { etiqueta: "Proyectos totales", valor: proyectos.length },
        { etiqueta: "En curso", valor: proyectos.filter(p => p.estado === "En curso").length },
        { etiqueta: "Finalizados", valor: proyectos.filter(p => p.estado === "Finalizado").length },
        { etiqueta: "Trabajadores asignados", valor: trabajadoresUnicos },
      ]} />
      <BarraFiltros><label className="nero-campo">Buscar por código o título<input type="search" value={buscarProyecto} onChange={e => { setBuscarProyecto(e.target.value); setPaginaProyectos(1); }} /></label><label className="nero-campo">Estado<select value={estadoProyecto} onChange={e => { setEstadoProyecto(e.target.value); setPaginaProyectos(1); }}><option value="">Todos</option><option>En curso</option><option>Finalizado</option></select></label></BarraFiltros>
      <TablaResponsiva anchoMinimo={1000}><thead><tr>{["Código", "Proyecto", "Contratista", "Responsable SST", "Inicio", "Fin", "Estado", "Acciones"].map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{visibles.slice((paginaLista - 1) * 10, paginaLista * 10).map(p => <tr key={p.id}><td>{p.valores.codigo}</td><td><button className="nero-enlace" onClick={() => setProyectoId(p.id)}>{p.nombre}</button></td><td>{p.valores.contratista}</td><td>{p.valores.responsableSst || "Sin asignar"}</td><td className="whitespace-nowrap">{fechaVisible(p.valores.fechaInicio)}</td><td className="whitespace-nowrap">{fechaVisible(p.valores.fechaFin)}</td><td><span className="nero-estado">{p.estado}</span></td><td>{acciones(p)}</td></tr>)}</tbody></TablaResponsiva>
      <Paginacion total={visibles.length} pagina={paginaLista} cambiar={setPaginaProyectos} singular="proyecto" plural="proyectos" />
      {!visibles.length && <EstadoVacio texto={proyectos.length ? "No hay proyectos que coincidan con la búsqueda." : "Registra un proyecto para gestionar sus trabajadores y documentos."} />}
    </> : <SelectorBuscable compacto nombre="proyecto" etiqueta="Proyecto" opciones={proyectos} seleccion={proyecto ? [proyecto.id] : []} cambiar={ids => { setProyectoId(ids[0] || ""); setPagina(1); setPaginaDocumentos(1); }} />}
    {seccion !== "proyectos" && !proyecto && <EstadoVacio texto={proyectos.length ? "Selecciona un proyecto para consultar este apartado." : "Primero registra un proyecto en Proyectos en curso."} />}
    {proyecto && <section className="nero-tarjeta">
      {seccion === "proyectos" && <h2 className="mb-3 text-lg font-semibold">{proyecto.nombre}</h2>}
      {seccion === "proyectos" && <><DetalleDatos datos={{ Código: proyecto.valores.codigo, "Título del proyecto": proyecto.nombre, "Contratista asignada": proyecto.valores.contratista, "Porcentaje de cumplimiento": "No calculable: criterios documentales pendientes de confirmación", "Responsable SST": proyecto.valores.responsableSst, Teléfono: proyecto.valores.telefonoSst, Correo: proyecto.valores.correoSst, "Fecha de inicio": fechaVisible(proyecto.valores.fechaInicio), "Fecha de fin": fechaVisible(proyecto.valores.fechaFin), Descripción: proyecto.valores.descripcion, "Trabajadores asignados": asignados.map(p => p.nombre).join(", ") || "Sin asignaciones" }} />
        <div className="nero-acciones">{editar && <button className="nero-boton nero-secundario" onClick={() => abrir("sst")}>Editar responsable SST</button>}{documentos.map(d => <Link className="nero-enlace" key={d} href={`/gestion/gosst-proyectos/${d}?proyecto=${proyecto.id}`}>{seccionesProyectosContratistas.find(s => s.id === d)?.titulo}</Link>)}</div></>}
      {seccion === "trabajadores" && <p>{cantidad(asignados.length, "trabajador asignado", "trabajadores asignados")} · {personas.length} disponibles en el catálogo. {asignados.length ? "La asignación no acredita habilitación de acceso." : personas.length ? "Utiliza Modificar trabajadores asignados para seleccionar personas." : "Registra trabajadores para poder asignarlos."}</p>}
      {["proyectos", "trabajadores"].includes(seccion) && <div className="nero-acciones">{editar && <button className="nero-boton" onClick={() => abrir("asignar")}>Modificar trabajadores asignados</button>}<button className="nero-boton nero-secundario" onClick={() => abrir("resumen")}>Ver tabla resumen</button><button className="nero-boton nero-secundario" onClick={() => abrir("consolidado")}>Descargar consolidado Proyecto - Trabajadores</button></div>}

      {seccion === "trabajadores" && <><TablaResponsiva anchoMinimo={680}><thead><tr>{["Identificación", "Nombre", "Puesto", "Asignación", "Estado del trabajador"].map(c => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{asignados.map(persona => <tr key={persona.id}>
            <td>{[persona.valores.tipoDocumento, persona.valores.numeroDocumento].filter(Boolean).join(" ") || "Sin registrar"}</td>
            <td>{persona.nombre}</td>
            <td>{puestos.find(p => p.id === persona.valores.puesto && p.empresaId === empresaActual)?.nombre || "Sin puesto"}</td>
            <td>Asignado</td><td>{persona.estado || "Sin información"}</td>
          </tr>)}</tbody></TablaResponsiva>
        {!asignados.length && <p className="p-4">Este proyecto todavía no tiene trabajadores asignados.</p>}
      </>}
      {documentos.includes(seccion) && <>
        <BarraFiltros>
          <FiltrosDocumentales valor={filtro} cambiar={valor => { setFiltro(valor); setPaginaDocumentos(1); }}
            evaluaciones={[...new Set(["Pendiente de evaluación", ...documentosDelProyecto.map(r => r.estado)])]} />
        </BarraFiltros>
        <div className="space-y-3 md:hidden">
          {documentosProyecto.slice((paginaDocs - 1) * 10, paginaDocs * 10).map(r => <TarjetaRegistro key={r.id} codigo={r.valores.codigo} titulo={r.nombre} acciones={acciones(r)}>
            <p className="mt-2 text-sm">{fechaVisible(r.valores.fechaRegistro)} · <ResumenAdjuntos archivos={r.archivos} /></p>
            <p className="mt-1 text-sm">{r.estado}</p>
            <p className="mt-1 text-xs text-slate-500">Vigencia: {estadoVigencia(r.valores.inicioVigencia, r.valores.finVigencia, hoy)}</p>
            {r.valores.observacion && <p className="mt-2 line-clamp-2 break-words text-sm text-slate-500">{r.valores.observacion}</p>}
          </TarjetaRegistro>)}
        </div>
        <TablaResponsiva anchoMinimo={1040} soloEscritorio fija>
            <colgroup>{[140, 240, 150, 90, 160, 140, 120].map((ancho, i) => <col key={i} style={{ width: ancho }} />)}</colgroup>
            <thead><tr>{["Código", "Documento", "Registro", "Adjuntos", "Evaluación y vigencia", "Evaluado", "Acciones"].map(c => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{documentosProyecto.slice((paginaDocs - 1) * 10, paginaDocs * 10).map(r => <tr key={r.id}>
              <td className="break-words">{r.valores.codigo}</td>
              <td><span className="line-clamp-2 break-words" title={r.nombre}>{r.nombre}</span>{r.valores.observacion && <p className="mt-1 line-clamp-2 break-words text-sm text-slate-500" title={r.valores.observacion}>{r.valores.observacion}</p>}</td>
              <td>{fechaVisible(r.valores.fechaRegistro)}</td>
              <td><ResumenAdjuntos archivos={r.archivos} /></td>
              <td><span className="text-sm">{r.estado}</span><p className="mt-1 text-xs text-slate-500">{estadoVigencia(r.valores.inicioVigencia, r.valores.finVigencia, hoy)}</p></td>
              <td>{r.valores.fechaEvaluacion ? fechaVisible(r.valores.fechaEvaluacion) : "Sin evaluar"}</td>
              <td className="sticky right-0 bg-white shadow-[-2px_0_4px_#0000000a]">{acciones(r)}</td>
            </tr>)}</tbody>
          </TablaResponsiva>
        <Paginacion total={documentosProyecto.length} pagina={paginaDocs} cambiar={setPaginaDocumentos} singular="documento" plural="documentos" />
        {!documentosProyecto.length && <EstadoVacio texto="No hay documentos para esta consulta. Puedes registrar una evidencia o revisar los filtros." />}
      </>}
    </section>}
    {modal && <ModalRegistro tituloId={id} cerrar={() => setModal(null)}><h2 id={id} className="mb-4 text-xl font-semibold">{modal === "documento" ? "Registrar documento" : modal === "sst" ? "Responsable SST" : modal === "asignar" ? "Modificar trabajadores asignados" : modal === "resumen" ? "Tabla resumen de trabajadores" : modal === "consolidado" ? "Consolidado Proyecto - Trabajadores" : "Proyecto"}</h2>
      {modal === "documento" && proyecto && <DocumentoProyecto proyecto={proyecto} seccion={seccion} guardado={() => { setModal(null); setMensaje("Documento registrado, pendiente de evaluación."); }} />}
      {(modal === "nuevo" || modal === "editar") && <FormularioRegistro clave={claveProyecto} seccion={seccionesProyectosContratistas[0]} registro={modal === "editar" ? proyecto : undefined} cancelar={() => setModal(null)} guardado={nuevoId => { setProyectoId(nuevoId); setModal(null); setMensaje("Proyecto guardado."); }} />}
      {modal === "sst" && proyecto && <form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); actualizar(Object.fromEntries(["responsableSst", "telefonoSst", "correoSst"].map(c => [c, String(f.get(c) || "").trim()]))); }}>{[["responsableSst", "Responsable", "text"], ["telefonoSst", "Teléfono", "tel"], ["correoSst", "Correo", "email"]].map(([campo, titulo, tipo]) => <div className="nero-campo" key={campo}><label htmlFor={campo}>{titulo}</label><input id={campo} name={campo} type={tipo} defaultValue={proyecto.valores[campo]} required maxLength={160} /></div>)}<button className="nero-boton">Guardar</button></form>}
      {modal === "asignar" && <form onSubmit={e => { e.preventDefault(); actualizar({ trabajadores: seleccion.join("|") }); }}><SelectorBuscable nombre="trabajadores" etiqueta="Trabajadores" multiple opciones={personas} seleccion={seleccion} cambiar={setSeleccion} columnas={[{ titulo: "Tipo de documento", contenido: id => personas.find(p => p.id === id)?.valores.tipoDocumento || "Sin información" }, { titulo: "Número de documento", contenido: id => personas.find(p => p.id === id)?.valores.numeroDocumento || "Sin información" }]} /><button className="nero-boton">Guardar</button></form>}
      {modal === "resumen" && <><div className="nero-campo"><label htmlFor="buscar-trabajador">Buscar por documento, nombre o apellido</label><input id="buscar-trabajador" type="search" value={busqueda} onChange={e => { setBusqueda(e.target.value); setPagina(1); }} /></div><TablaResponsiva anchoMinimo={960}><thead><tr>{columnasResumen.map(c => <th className="min-w-40" key={c}>{c}</th>)}</tr></thead><tbody>{personasVisibles.slice((paginaResumen - 1) * 10, paginaResumen * 10).map(p => <tr key={p.id}>{fila(p).map((valor, i) => <td key={i}>{valor}</td>)}</tr>)}</tbody></TablaResponsiva>{!personasVisibles.length && <p>No hay trabajadores asignados que coincidan.</p>}<Paginacion total={personasVisibles.length} pagina={paginaResumen} cambiar={setPagina} singular="trabajador" plural="trabajadores" /></>}
      {modal === "consolidado" && proyecto && <form onSubmit={e => { e.preventDefault(); if (!seleccion.length) return; const f = new FormData(e.currentTarget); const filas = [["REPORTE DE DEMOSTRACIÓN — NO ACREDITA HABILITACIÓN"], ["Proyecto", proyecto.nombre], ["Fecha de trabajo", String(f.get("fecha"))], ["Detalle de la actividad", String(f.get("detalle"))], columnasResumen, ...asignados.filter(p => seleccion.includes(p.id)).map(fila)]; descargar(new Blob(["\uFEFF" + filas.map(f => f.map(celdaCsv).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }), "DEMO-proyecto-trabajadores.csv"); setModal(null); }}><div className="nero-campo"><label htmlFor="proyecto-reporte">Proyecto asignado</label><input id="proyecto-reporte" readOnly value={proyecto.nombre} /></div><SelectorBuscable etiqueta="Trabajadores" nombre="trabajadores" multiple requerido opciones={asignados} seleccion={seleccion} cambiar={setSeleccion} /><div className="nero-campo"><label htmlFor="fecha-reporte">Fecha de trabajo</label><input id="fecha-reporte" name="fecha" type="date" required /></div><div className="nero-campo"><label htmlFor="detalle-reporte">Detalle de la actividad</label><textarea id="detalle-reporte" name="detalle" required maxLength={5000} /></div><button className="nero-boton" disabled={!asignados.length}>Descargar</button></form>}
      {error && <p role="alert" className="nero-error">{error}</p>}{modal !== "nuevo" && modal !== "editar" && <button className="nero-boton nero-secundario" onClick={() => setModal(null)}>{modal === "resumen" ? "Cerrar" : "Cancelar"}</button>}
    </ModalRegistro>}
  </main>;
}

function DocumentoProyecto({ proyecto, seccion, guardado }: { proyecto: Registro; seccion: string; guardado: () => void }) {
  const { guardar } = useModulosDemo();
  const [evidencias, setEvidencias] = useState<File[]>([]);
  const [procedimiento, setProcedimiento] = useState<File[]>([]);
  const [error, setError] = useState("");
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!evidencias.length || (seccion === "iperc" && !procedimiento.length)) { setError("Adjunta la evidencia y, para IPERC, el procedimiento adicional."); return; }
    const f = new FormData(e.currentTarget);
    const resultado = guardar("gosst-proyectos/" + seccion, { nombre: seccionesProyectosContratistas.find(s => s.id === seccion)!.titulo + " — " + proyecto.nombre, estado: "Pendiente de evaluación", valores: { proyecto: proyecto.id, codigo: "DEMO-" + crypto.randomUUID().slice(0, 8), fechaRegistro: new Date().toISOString(), fechaEvaluacion: "", observacion: String(f.get("observacion") || ""), cantidadEvidencias: String(evidencias.length) }, archivos: [...evidencias, ...procedimiento] });
    if (resultado.error) setError(resultado.error); else { setEvidencias([]); setProcedimiento([]); setError(""); e.currentTarget.reset(); guardado(); }
  }
  return <form className="nero-tarjeta" onSubmit={enviar}><h3>Registrar documento</h3><ArchivosDemo etiqueta="Evidencia" archivos={evidencias} cambiar={setEvidencias} error={setError} />{seccion === "iperc" && <ArchivosDemo etiqueta="Procedimiento de IPERC, archivo adicional" archivos={procedimiento} cambiar={setProcedimiento} error={setError} />}<div className="nero-campo"><label htmlFor="observacion-contratista">Observación del contratista</label><textarea id="observacion-contratista" name="observacion" maxLength={5000} /></div>{error && <p role="alert" className="nero-error">{error}</p>}<button className="nero-boton">Enviar</button></form>;
}
