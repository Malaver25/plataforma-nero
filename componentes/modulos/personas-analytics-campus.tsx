"use client";

import { AccionesModulo } from "./acciones-registro";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useModulosDemo, type Registro, type Valores } from "@/contexto/modulos-demo";
import { useDemo } from "@/contexto/demostracion";
import { destinatariosDocumento } from "@/modulos/documentacion-personas";
import GestorPersonas from "./gestor-personas";
import { Formacion } from "./ayuda-formacion";

function Indicadores({ datos }: { datos: [string, number | string][] }) {
  return <dl className="my-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{datos.map(([label, value]) => <div key={label} className="nero-tarjeta"><dt>{label}</dt><dd className="text-2xl font-semibold">{value}</dd></div>)}</dl>;
}

export function AnalyticsPersonas() {
  const { registros } = useModulosDemo();
  const [vista, setVista] = useState("consultas-locales");
  const consultas = registros.filter(r => r.clave === "personas/consultas-locales" && !r.archivado);
  const monitores = registros.filter(r => r.clave === "personas/monitorizaciones-locales" && !r.archivado);
  return <section className="nero-tarjeta">
    <p className="nero-demo">Analytics local de AYTANA: consultas sobre usuarios y registros de esta demostración. Las revisiones son manuales; no se consulta un proveedor externo ni se comprueban antecedentes.</p>
    <div className="nero-acciones">{[["consultas-locales", "Consultas"], ["monitorizaciones-locales", "Monitorizaciones"]].map(([id, nombre]) => <button type="button" className={"nero-boton" + (vista === id ? "" : " nero-secundario")} aria-pressed={vista === id} key={id} onClick={() => setVista(id)}>{nombre}</button>)}</div>
    <Indicadores datos={[["Consultas activas", consultas.filter(r => r.estado === "Activa").length], ["Monitorizaciones activas", monitores.filter(r => r.estado === "Activa").length], ["Consultas que requieren revisión", consultas.filter(r => r.valores.resultado === "Requiere revisión").length], ["Monitorizaciones que requieren revisión", monitores.filter(r => r.valores.resultado === "Requiere revisión").length]]} />
    <GestorPersonas key={vista} seccionId={vista} resultado={r => <ResultadoConsulta registro={r} />} />
  </section>;
}

function ResultadoConsulta({ registro }: { registro: Registro }) {
  const { registros, guardar } = useModulosDemo();
  const { usuarios, empresaActual } = useDemo();
  const [mensaje, setMensaje] = useState("");
  const ids = (registro.valores.personas || "").split("|");
  const personas = usuarios.filter(u => u.empresaId === empresaActual && ids.includes(u.id));
  const documentos = registros.filter(r => r.clave === "personas/documentacion" && !r.archivado && destinatariosDocumento(r.valores).some(id => ids.includes(id)));
  const matriculas = registros.filter(r => r.clave === "personas/matriculas" && !r.archivado && ids.includes(r.valores.persona));
  const pendientes = documentos.filter(r => r.estado !== "Completado").length + matriculas.filter(r => r.estado !== "Completado").length;
  return <div className="mt-4"><h4>Resumen actual de los usuarios seleccionados</h4><Indicadores datos={[["Usuarios", personas.length], ["Documentos asignados", documentos.length], ["Matrículas", matriculas.length], ["Documentos / matrículas pendientes", pendientes]]} /><p>Propuesta AYTANA: la revisión local detecta documentos o matrículas sin completar. No evalúa riesgos personales ni sustituye una verificación externa.</p><button type="button" className="nero-boton" disabled={registro.archivado} onClick={() => {
    const r = guardar(registro.clave, { ...registro, valores: { ...registro.valores, resultado: pendientes ? "Requiere revisión" : "Sin hallazgos", ultimaRevision: new Date().toISOString(), pendientesObservados: String(pendientes) } });
    setMensaje(r.error || "Revisión manual registrada con los datos actuales.");
  }}>Ejecutar revisión local</button>{registro.valores.ultimaRevision && <p>Última revisión: {registro.valores.ultimaRevision} · Pendientes observados: {registro.valores.pendientesObservados}</p>}<p role="status">{mensaje}</p></div>;
}

type EdicionCampus = { seccionId: "cursos" | "matriculas"; registro?: Registro; iniciales?: Valores };
export type EditorCampus = (datos: EdicionCampus & { cancelar: () => void; guardado: (id: string) => void }) => ReactNode;

export function CampusPersonas({ formulario }: { formulario?: EditorCampus }) {
  const { registros } = useModulosDemo();
  const { usuarios, empresaActual } = useDemo();
  const [edicion, setEdicion] = useState<EdicionCampus | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [vista, setVista] = useState("catalogo");
  const [buscar, setBuscar] = useState("");
  const [estado, setEstado] = useState("");
  const [pagina, setPagina] = useState(1);
  const cursos = registros.filter(r => r.clave === "personas/cursos" && !r.archivado);
  const matriculas = registros.filter(r => r.clave === "personas/matriculas" && !r.archivado);
  const acciones = registros.filter(r => r.clave === "personas/formacion" && !r.archivado && r.valores.contratada === "si");
  const contratadas = vista === "contratadas";
  const listado = (contratadas ? acciones : cursos).filter(r => (!estado || estado === r.estado) && (r.nombre + " " + (r.valores.descripcion || "")).toLocaleLowerCase().includes(buscar.toLocaleLowerCase()));
  const total = Math.max(1, Math.ceil(listado.length / 8)), pag = Math.min(pagina, total);
  function editar(datos: EdicionCampus) { setEdicion(datos); setMensaje(""); }
  if (edicion && formulario) return <section aria-label="Formulario del Campus"><button type="button" className="nero-enlace mb-4" onClick={() => setEdicion(null)}>Volver al Campus</button>{formulario({ ...edicion, cancelar: () => setEdicion(null), guardado: () => { setEdicion(null); setMensaje("Registro guardado en el Campus de esta empresa."); } })}</section>;
  return <section>
    {mensaje && <p role="status" className="nero-exito">{mensaje}</p>}
    <Indicadores datos={[["Cursos disponibles", cursos.filter(r => r.estado === "Disponible").length], ["Matrículas activas", matriculas.length], ["Matrículas completadas", matriculas.filter(r => r.estado === "Completado").length], ["Avance medio", (matriculas.length ? Math.round(matriculas.reduce((s, r) => s + Number(r.valores.avance || 0), 0) / matriculas.length) : 0) + " %"]]} />
    <div className="nero-acciones">{[["catalogo", "Catálogo formativo"], ["recursos", "Estudiar recursos"], ["matriculas", "Matrículas y progreso"], ["contratadas", "Acciones formativas contratadas"]].map(([id, titulo]) => <button className={"nero-boton" + (vista === id ? "" : " nero-secundario")} aria-pressed={vista === id} key={id} onClick={() => { setVista(id); setEstado(""); setBuscar(""); setPagina(1); }}>{titulo}</button>)}</div>
    {vista === "recursos" ? <Formacion campus agregarRecurso={formulario ? () => editar({ seccionId: "cursos" }) : undefined} /> : vista === "matriculas" ? <section className="nero-tarjeta mt-4"><h2>Matrículas y progreso del Campus</h2>{formulario && <button className="nero-boton" onClick={() => editar({ seccionId: "matriculas" })}>Matricular usuario</button>}<div className="nero-tabla"><table><thead><tr><th>Curso</th><th>Usuario</th><th>Estado</th><th>Avance</th><th>Acciones</th></tr></thead><tbody>{matriculas.map(r => <tr key={r.id}><td>{registros.find(c => c.id === r.valores.curso)?.nombre || "Curso no disponible"}</td><td>{usuarios.find(u => u.empresaId === empresaActual && u.id === r.valores.persona)?.nombre || "Usuario no disponible"}</td><td><span className="nero-estado" data-estado={r.estado}>{r.estado}</span></td><td>{r.valores.avance || 0} %</td><td><AccionesModulo registro={r} editar={formulario ? () => editar({ seccionId: "matriculas", registro: r }) : undefined} /></td></tr>)}</tbody></table></div>{!matriculas.length && <p className="nero-vacio">No hay matrículas registradas.</p>}</section> : <section className="nero-tarjeta mt-4"><h2>{contratadas ? "Acciones formativas contratadas" : "Catálogo de cursos"}</h2><p className="nero-demo">Datos propios de la demostración. No hay compra, contratación ni certificados externos.</p><div className="nero-acciones">{contratadas ? <Link className="nero-boton" href="/gestion/personas/formacion?crear=1&contratada=si">Registrar acción contratada</Link> : formulario && <button className="nero-boton" onClick={() => editar({ seccionId: "cursos" })}>Crear curso</button>}</div>
      <div className="nero-filtros"><div><label htmlFor="campus-buscar">Buscar por denominación</label><input id="campus-buscar" type="search" value={buscar} onChange={e => { setBuscar(e.target.value); setPagina(1); }} /></div><div><label htmlFor="campus-estado">Estado</label><select id="campus-estado" value={estado} onChange={e => { setEstado(e.target.value); setPagina(1); }}><option value="">Todos</option>{(contratadas ? ["Planificada", "En curso", "Realizada", "Cancelada"] : ["Borrador", "Disponible"]).map(e => <option key={e}>{e}</option>)}</select></div></div>
      <div className="nero-tabla"><table><thead><tr><th>Denominación</th><th>Estado</th><th>Duración (horas)</th><th>{contratadas ? "Inicio" : "Matrículas"}</th><th>Acciones</th></tr></thead><tbody>{listado.slice((pag - 1) * 8, pag * 8).map(r => <tr key={r.id}><td>{r.nombre}</td><td><span className="nero-estado" data-estado={r.estado}>{r.estado}</span></td><td>{r.valores.duracion || "Sin dato"}</td><td>{contratadas ? r.valores.fechaInicio || "Sin fecha" : matriculas.filter(m => m.valores.curso === r.id).length}</td><td><AccionesModulo registro={r} editar={!contratadas && formulario ? () => editar({ seccionId: "cursos", registro: r }) : undefined} />{!contratadas && formulario && <button className="nero-enlace mt-2" onClick={() => editar({ seccionId: "matriculas", iniciales: { curso: r.id } })}>Matricular</button>}</td></tr>)}</tbody></table></div>{!listado.length && <p className="nero-vacio">No hay registros que coincidan con los filtros.</p>}
      <div className="nero-paginacion"><span>Página {pag} de {total}</span><div><button disabled={pag <= 1} onClick={() => setPagina(pag - 1)}>Anterior</button><button disabled={pag >= total} onClick={() => setPagina(pag + 1)}>Siguiente</button></div></div>
    </section>}
  </section>;
}
