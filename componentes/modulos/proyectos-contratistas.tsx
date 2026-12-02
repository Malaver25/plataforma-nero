"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useDemo } from "@/contexto/demostracion";
import { useModulosDemo, type Registro, type Valores } from "@/contexto/modulos-demo";
import { seccionesProyectosContratistas, columnasResumen, celdaCsv } from "@/modulos/proyectos-contratistas";
import { AccionesRegistro, AccionesModulo, DetalleDatos, ModalRegistro } from "./acciones-registro";
import { FormularioRegistro, descargar } from "./pantalla-modulo";
import { SelectorBuscable } from "./selector-buscable";
import { ArchivosDemo } from "./archivos-demo";
import { IndicadoresDocumento, FiltrosDocumentales, type FiltroDocumental } from "./documentacion-compartida";
import { estadoVigencia } from "@/modulos/vigencia-documental";
import { useFechaActual } from "./fecha-actual";

const claveProyecto = "gosst-proyectos/proyectos";
const documentos = ["iperc", "plan-emergencia", "pets"];
export default function ProyectosContratistas({ seccion }: { seccion: string }) {
  const { registros, guardar, eliminar } = useModulosDemo();
  const { usuarios, usuarioActual, empresaActual, puestos, empresas } = useDemo();
  const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
  const nivel = puestos.find(p => p.id === usuario?.puestoId)?.permisos["gosst-proyectos"];
  const editar = usuario?.rol === "Administrador" || (usuario?.rol === "Operador" && ["Edición", "Revisión", "Aprobación"].includes(nivel || ""));
  const proyectos = registros.filter(r => r.clave === claveProyecto && !r.archivado);
  const parametros = useSearchParams();
  const [proyectoId, setProyectoId] = useState(parametros.get("proyecto") || "");
  const proyecto = proyectos.find(p => p.id === proyectoId);
  const [modal, setModal] = useState<"nuevo" | "editar" | "sst" | "asignar" | "resumen" | "consolidado" | null>(null);
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const [pagina, setPagina] = useState(1);
  const id = useId();
  const personas = usuarios.filter(u => u.empresaId === empresaActual);
  const asignados = personas.filter(u => proyecto?.valores.trabajadores?.split("|").includes(u.id));
  const [filtro, setFiltro] = useState<FiltroDocumental>({ busqueda: "", evaluacion: "", vigencia: "" });
  const hoy = useFechaActual();
  const nombreEmpresa = empresas.find(e => e.id === empresaActual)?.razonSocial || empresaActual;
  function abrir(vista: typeof modal) { setError(""); setMensaje(""); setSeleccion(proyecto?.valores.trabajadores?.split("|").filter(Boolean) || []); setModal(vista); }
  function actualizar(valores: Valores) {
    if (!proyecto || !editar) return;
    const resultado = guardar(claveProyecto, { ...proyecto, valores: { ...proyecto.valores, ...valores } });
    if (resultado.error) setError(resultado.error); else { setModal(null); setMensaje("Cambios guardados en la demostración."); }
  }
  function fila(persona: typeof personas[number]) {
    // No equiparar una cuenta demo a un expediente documental verificado.
    return columnasResumen.map((_, i) => i === 0 ? "No verificado" : i === 3 ? persona.nombre : i === 4 ? nombreEmpresa : i === 5 ? puestos.find(p => p.id === persona.puestoId && p.empresaId === empresaActual)?.nombre || "Sin puesto" : i >= 10 && i <= 24 ? "Sin expediente documental integrado" : "Sin información");
  }
  const personasVisibles = asignados.filter(u => fila(u).slice(3, 8).join(" ").toLocaleLowerCase().includes(busqueda.toLocaleLowerCase()));
  const documentosProyecto = registros.filter(r => r.valores.proyecto === proyecto?.id && r.clave === "gosst-proyectos/" + seccion && !r.archivado).filter(r => r.nombre.toLocaleLowerCase().includes(filtro.busqueda.toLocaleLowerCase()) && (!filtro.evaluacion || r.estado === filtro.evaluacion) && (!filtro.vigencia || estadoVigencia(r.valores.inicioVigencia, r.valores.finVigencia, hoy) === filtro.vigencia));
  return <main className="nero-contenido"><h1>{seccionesProyectosContratistas.find(s => s.id === seccion)?.titulo}</h1>
    <p className="nero-texto-secundario">Demostración. La asignación no acredita habilitación documental. El catálogo de trabajadores aún no está implementado: se utilizan las personas demo de la empresa activa, sin inventar documentos ni identidades.</p>
    {mensaje && <p role="status">{mensaje}</p>}
    <SelectorBuscable nombre="proyecto" etiqueta="Proyecto" opciones={proyectos} seleccion={proyecto ? [proyecto.id] : []} cambiar={ids => { setProyectoId(ids[0] || ""); setPagina(1); }} />
    {editar && seccion === "proyectos" && <button className="nero-boton" onClick={() => abrir("nuevo")}>Nuevo proyecto</button>}
    {!proyectos.length && <p>No hay proyectos registrados en esta empresa.</p>}
    {proyecto && <section className="nero-tarjeta">
      <h2>{proyecto.nombre}</h2>
      {seccion === "proyectos" && <><DetalleDatos datos={{ Código: proyecto.valores.codigo, "Título del proyecto": proyecto.nombre, "Contratista asignada": proyecto.valores.contratista, "Porcentaje de cumplimiento": "No calculable: criterios documentales pendientes de confirmación", "Responsable SST": proyecto.valores.responsableSst, Teléfono: proyecto.valores.telefonoSst, Correo: proyecto.valores.correoSst, "Fecha de inicio": proyecto.valores.fechaInicio, "Fecha de fin": proyecto.valores.fechaFin, Descripción: proyecto.valores.descripcion, "Trabajadores asignados": asignados.map(p => p.nombre).join(", ") || "Sin asignaciones" }} />
        <div className="nero-acciones"><AccionesModulo registro={proyecto} editar={() => abrir("editar")} />{editar && <button className="nero-boton nero-secundario" onClick={() => abrir("sst")}>Editar responsable SST</button>}{documentos.map(d => <Link className="nero-enlace" key={d} href={`/gestion/gosst-proyectos/${d}?proyecto=${proyecto.id}`}>{seccionesProyectosContratistas.find(s => s.id === d)?.titulo}</Link>)}</div></>}
      {["proyectos", "trabajadores"].includes(seccion) && <div className="nero-acciones">{editar && <button className="nero-boton" onClick={() => abrir("asignar")}>Modificar trabajadores asignados</button>}<button className="nero-boton nero-secundario" onClick={() => abrir("resumen")}>Ver tabla resumen</button><button className="nero-boton nero-secundario" onClick={() => abrir("consolidado")}>Descargar consolidado Proyecto - Trabajadores</button></div>}
      {documentos.includes(seccion) && <><FiltrosDocumentales valor={filtro} cambiar={setFiltro} evaluaciones={["Pendiente de evaluación"]} />
        {editar && <DocumentoProyecto key={proyecto.id + seccion} proyecto={proyecto} seccion={seccion} guardado={() => setMensaje("Documento enviado; pendiente de evaluación. No se ha aprobado automáticamente.")} />}
        <div className="overflow-x-auto"><table className="nero-tabla"><thead><tr>{["Código", "Detalle", "Fecha de registro", "Archivos", "Evaluación y vigencia", "Fecha de evaluación", "Acciones"].map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{documentosProyecto.map(r => <tr key={r.id}><td>{r.valores.codigo}</td><td>{r.nombre}<p>{r.valores.observacion}</p></td><td>{r.valores.fechaRegistro}</td><td><DetalleDatos datos={Object.fromEntries(r.archivos.map((f, i) => [(i < Number(r.valores.cantidadEvidencias) ? "Evidencia: " : "Procedimiento IPERC: ") + f.name, f]))} /></td><td><IndicadoresDocumento evaluacion={r.estado} inicio={r.valores.inicioVigencia || ""} fin={r.valores.finVigencia || ""} /></td><td>{r.valores.fechaEvaluacion || "Sin evaluar"}</td><td><AccionesRegistro nombre={r.nombre} detalle={<DetalleDatos datos={{ ...r.valores, Estado: r.estado, Archivos: r.archivos }} />} eliminar={usuario?.rol === "Administrador" ? () => eliminar(r.id) : undefined} /></td></tr>)}</tbody></table></div>{!documentosProyecto.length && <p>No hay documentos que coincidan con los filtros.</p>}</>}
    </section>}
    {modal && <ModalRegistro tituloId={id} cerrar={() => setModal(null)}><h2 id={id}>{modal === "sst" ? "Responsable SST" : modal === "asignar" ? "Modificar trabajadores asignados" : modal === "resumen" ? "Tabla resumen de trabajadores" : modal === "consolidado" ? "Consolidado Proyecto - Trabajadores" : "Proyecto"}</h2>
      {(modal === "nuevo" || modal === "editar") && <FormularioRegistro clave={claveProyecto} seccion={seccionesProyectosContratistas[0]} registro={modal === "editar" ? proyecto : undefined} cancelar={() => setModal(null)} guardado={nuevoId => { setProyectoId(nuevoId); setModal(null); setMensaje("Proyecto guardado."); }} />}
      {modal === "sst" && proyecto && <form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); actualizar(Object.fromEntries(["responsableSst", "telefonoSst", "correoSst"].map(c => [c, String(f.get(c) || "").trim()]))); }}>{[["responsableSst", "Responsable", "text"], ["telefonoSst", "Teléfono", "tel"], ["correoSst", "Correo", "email"]].map(([campo, titulo, tipo]) => <div className="nero-campo" key={campo}><label htmlFor={campo}>{titulo}</label><input id={campo} name={campo} type={tipo} defaultValue={proyecto.valores[campo]} required maxLength={160} /></div>)}<button className="nero-boton">Guardar</button></form>}
      {modal === "asignar" && <form onSubmit={e => { e.preventDefault(); actualizar({ trabajadores: seleccion.join("|") }); }}><SelectorBuscable nombre="trabajadores" etiqueta="Trabajadores" multiple opciones={personas} seleccion={seleccion} cambiar={setSeleccion} columnas={[{ titulo: "Tipo de documento", contenido: () => "Sin información" }, { titulo: "Número de documento", contenido: () => "Sin información" }]} /><button className="nero-boton">Guardar</button></form>}
      {modal === "resumen" && <><div className="nero-campo"><label htmlFor="buscar-trabajador">Buscar por documento, nombre o apellido</label><input id="buscar-trabajador" type="search" value={busqueda} onChange={e => { setBusqueda(e.target.value); setPagina(1); }} /></div><div className="overflow-x-auto"><table className="nero-tabla"><thead><tr>{columnasResumen.map(c => <th className="min-w-40" key={c}>{c}</th>)}</tr></thead><tbody>{personasVisibles.slice((pagina - 1) * 10, pagina * 10).map(p => <tr key={p.id}>{fila(p).map((valor, i) => <td key={i}>{valor}</td>)}</tr>)}</tbody></table></div>{!personasVisibles.length && <p>No hay trabajadores asignados que coincidan.</p>}<div className="nero-acciones"><button disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>Anterior</button><span>Página {pagina}</span><button disabled={pagina * 10 >= personasVisibles.length} onClick={() => setPagina(pagina + 1)}>Siguiente</button></div></>}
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
