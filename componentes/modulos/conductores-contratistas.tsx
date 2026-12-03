"use client";

import { useSearchParams } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { useDemo } from "@/contexto/demostracion";
import { useModulosDemo, type Registro } from "@/contexto/modulos-demo";
import { claveConductor, licenciasDocumento, tiposLicencia, trabajadorConductor } from "@/modulos/conductores-contratistas";
import { claveTrabajador, ids } from "@/modulos/trabajadores-contratistas";
import { estadoVigencia } from "@/modulos/vigencia-documental";
import { modulos } from "@/modulos/catalogo";
import { AccionesRegistro, DetalleDatos, ModalRegistro } from "./acciones-registro";
import { SelectorBuscable } from "./selector-buscable";
import { FormularioDocumentoContratista } from "./formulario-documento-contratista";
import { FiltrosDocumentales, IndicadoresDocumento, type FiltroDocumental } from "./documentacion-compartida";
import { useFechaActual } from "./fecha-actual";

export default function ConductoresContratistas({ seccion }: { seccion: string }) {
  const { registros, eliminar } = useModulosDemo();
  const { usuarios, usuarioActual, empresaActual, puestos } = useDemo();
  const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
  const permisos = puestos.find(p => p.id === usuario?.puestoId && p.empresaId === empresaActual)?.permisos;
  const permiso = permisos?.["gosst-conductores/" + seccion] || permisos?.["gosst-conductores"];
  const editar = usuario?.rol === "Administrador" || (usuario?.rol === "Operador" && ["Edición", "Revisión", "Aprobación"].includes(permiso || ""));
  const parametros = useSearchParams();
  const solicitado = parametros.get("registrar");
    const [editor, setEditor] = useState<{ inicial?: string; registro?: Registro } | null>(() => editar && seccion !== "registro" && solicitado && registros.some(r => !r.archivado && r.clave === claveConductor && r.id === solicitado) ? { inicial: solicitado } : null);
  const [filtro, setFiltro] = useState<FiltroDocumental>({ busqueda: "", evaluacion: "", vigencia: "", actividad: "", desde: "", hasta: "" });
  const [pagina, setPagina] = useState(1);
  const [mensaje, setMensaje] = useState("");
  const hoy = useFechaActual(), id = useId();
  const esRegistro = seccion === "registro";
  const titulo = modulos.find(m => m.id === "gosst-conductores")!.secciones.find(s => s.id === seccion)!.titulo;
  const propios = registros.filter(r => r.clave === "gosst-conductores/" + seccion && !r.archivado);
  const conductorDe = (r: Registro) => esRegistro ? r : registros.find(c => c.id === r.valores.conductor && c.clave === claveConductor);
  const personaDe = (r: Registro) => { const conductor = conductorDe(r); return conductor ? trabajadorConductor(conductor, registros) : undefined; };
  const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
  const filtrados = propios.filter(r => {
    const persona = personaDe(r);
    return normalizar((persona?.nombre || "") + " " + (persona?.valores.numeroDocumento || "")).includes(normalizar(filtro.busqueda)) && (!filtro.actividad || persona?.estado === filtro.actividad) && (esRegistro || ((!filtro.evaluacion || r.estado === filtro.evaluacion) && (!filtro.vigencia || estadoVigencia(r.valores.inicioVigencia, r.valores.finVigencia, hoy) === filtro.vigencia) && (!filtro.desde || r.valores.fechaRegistro.slice(0, 10) >= filtro.desde) && (!filtro.hasta || r.valores.fechaRegistro.slice(0, 10) <= filtro.hasta)));
  });
  const paginas = Math.max(1, Math.ceil(filtrados.length / 10)), actual = Math.min(pagina, paginas);
  function detalle(r: Registro) {
    const persona = personaDe(r);
    return { Conductor: persona?.nombre || "Trabajador no disponible", Documento: persona?.valores.numeroDocumento, Estado: persona?.estado, "Tipo de licencia": esRegistro ? ids(r.valores.licencias).join(", ") : r.valores.tipoLicencia,
      ...(!esRegistro ? { Código: r.valores.codigo, "Inicio de vigencia": r.valores.inicioVigencia, "Fin de vigencia": r.valores.finVigencia, "Fecha de registro": r.valores.fechaRegistro, Evaluación: r.estado, "Fecha de evaluación": r.valores.fechaEvaluacion || "Sin evaluar", Observaciones: r.valores.observaciones || "Sin observaciones", Evidencias: r.archivos } : {}), Historial: r.historial };
  }
  return <section className="nero-tarjeta"><h1>{titulo}</h1><p className="nero-texto-secundario">Conductores vinculados a trabajadores de esta empresa. Su registro no habilita acceso ni aprueba documentos.</p>
    {mensaje && <p role="status">{mensaje}</p>}{editar && <button className="nero-boton" onClick={() => setEditor({})}>{esRegistro ? "Registrar conductor" : "Registrar documento"}</button>}
    {esRegistro ? <div className="nero-campo"><label htmlFor={id + "buscar"}>Buscar por nombre o documento</label><input id={id + "buscar"} type="search" value={filtro.busqueda} onChange={e => { setFiltro({ ...filtro, busqueda: e.target.value }); setPagina(1); }} /></div> : <FiltrosDocumentales trabajadores valor={filtro} evaluaciones={[...new Set(["Pendiente de evaluación", ...propios.map(r => r.estado)])]} cambiar={v => { setFiltro(v); setPagina(1); }} />}
    {filtro.desde && filtro.hasta && filtro.desde > filtro.hasta && <p role="alert">La fecha desde no puede ser posterior a hasta.</p>}
    <div className="overflow-x-auto"><table className="nero-tabla"><thead><tr>{(esRegistro ? ["Conductor", "Documento", "Estado del trabajador", "Tipos de licencia", "Acciones"] : ["Código", "Conductor", "Tipo de licencia", "Vigencia", "Evidencia", "Fecha de registro", "Evaluación", "Observaciones", "Acciones"]).map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{filtrados.slice((actual - 1) * 10, actual * 10).map(r => <tr key={r.id}>
      {!esRegistro && <td>{r.valores.codigo}</td>}<td>{personaDe(r)?.nombre || "Trabajador no disponible"}</td>
      {esRegistro ? <><td>{personaDe(r)?.valores.numeroDocumento}</td><td>{personaDe(r)?.estado}</td><td>{ids(r.valores.licencias).join(", ")}</td></> : <><td>{r.valores.tipoLicencia}</td><td>{r.valores.inicioVigencia} — {r.valores.finVigencia}<IndicadoresDocumento evaluacion={r.estado} inicio={r.valores.inicioVigencia} fin={r.valores.finVigencia} /></td><td><DetalleDatos datos={{ Evidencias: r.archivos }} /></td><td>{r.valores.fechaRegistro}</td><td>{r.estado}</td><td>{r.valores.observaciones || "Sin observaciones"}</td></>}
      <td><AccionesRegistro nombre={personaDe(r)?.nombre || r.nombre} detalle={<DetalleDatos datos={detalle(r)} />} editar={editar && (esRegistro || r.estado === "Pendiente de evaluación") ? () => setEditor({ registro: r }) : undefined} eliminar={usuario?.rol === "Administrador" ? () => eliminar(r.id) : undefined} /></td>
    </tr>)}</tbody></table></div>{!filtrados.length && <p>No hay registros que coincidan con los filtros.</p>}
    <div className="nero-acciones"><span>{filtrados.length} de {propios.length} registros · Página {actual} de {paginas}</span><button className="nero-boton nero-secundario" disabled={actual <= 1} onClick={() => setPagina(actual - 1)}>Anterior</button><button className="nero-boton nero-secundario" disabled={actual >= paginas} onClick={() => setPagina(actual + 1)}>Siguiente</button></div>
    {editor && <ModalRegistro tituloId={id} cerrar={() => setEditor(null)}><h2 id={id}>{titulo}</h2><FormularioConductor inicial={editor.inicial} seccion={seccion} registro={editor.registro} cancelar={() => setEditor(null)} guardado={() => { setEditor(null); setMensaje(esRegistro ? "Conductor guardado en demo." : "Documento guardado, pendiente de evaluación."); }} /></ModalRegistro>}
  </section>;
}

function FormularioConductor({ inicial, seccion, registro, cancelar, guardado }: { inicial?: string; seccion: string; registro?: Registro; cancelar: () => void; guardado: () => void }) {
  const { registros, guardar } = useModulosDemo();
  const esRegistro = seccion === "registro";
  const [seleccion, setSeleccion] = useState(registro?.valores[esRegistro ? "trabajador" : "conductor"] || inicial || "");
  const [licencias, setLicencias] = useState(ids(registro?.valores.licencias));
  const [tipo, setTipo] = useState(registro?.valores.tipoLicencia || "");
  const [actividad, setActividad] = useState("Activo");
  const [error, setError] = useState("");
  const id = useId();
  const conductores = registros.filter(r => r.clave === claveConductor && !r.archivado);
  const trabajadores = registros.filter(r => r.clave === claveTrabajador);
  const opciones = esRegistro ? trabajadores : conductores;
  const personaDe = (r: Registro) => esRegistro ? r : trabajadorConductor(r, registros);
  const conductor = conductores.find(r => r.id === seleccion);
  const tipos = licenciasDocumento(seccion).filter(t => ids(conductor?.valores.licencias).includes(t));
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const resultado = guardar(claveConductor, { id: registro?.id, nombre: "Registro de conductor", estado: "Registrado", valores: { trabajador: seleccion, licencias: licencias.join("|") }, archivos: [] });
    if (resultado.error) setError(resultado.error); else guardado();
  }
  const controles = <>
    {!opciones.length && <p>{esRegistro ? "Completa primero una ficha en Registro de trabajadores." : "Registra primero un conductor y sus tipos de licencia."}</p>}
    {!esRegistro && <div className="nero-campo"><label htmlFor={id + "actividad"}>Mostrar conductores</label><select id={id + "actividad"} value={actividad} onChange={e => setActividad(e.target.value)}><option value="">Todos</option><option value="Activo">Solo activos</option><option value="Inactivo">Solo inactivos</option></select></div>}
    <SelectorBuscable etiqueta={esRegistro ? "Trabajador existente" : "Conductor"} nombre="persona" requerido minimoBusqueda={3} opciones={opciones.map(r => ({ id: r.id, nombre: `${personaDe(r)?.nombre || "No disponible"} · ${personaDe(r)?.valores.numeroDocumento || "Sin documento"}` }))} filtrar={codigo => esRegistro || !actividad || personaDe(opciones.find(r => r.id === codigo)!)?.estado === actividad} seleccion={seleccion ? [seleccion] : []} cambiar={s => { setSeleccion(s[0] || ""); setTipo(""); }} />
    {esRegistro ? <fieldset className="space-y-2"><legend className="font-semibold">Tipo de licencia *</legend>{tiposLicencia.map(t => <label className="flex items-center gap-2" key={t}><input type="checkbox" checked={licencias.includes(t)} onChange={e => setLicencias(e.target.checked ? [...licencias, t] : licencias.filter(v => v !== t))} />{t}</label>)}</fieldset> : <><div className="nero-campo"><label htmlFor={id + "tipo"}>Tipo de licencia *</label><select id={id + "tipo"} value={tipo} onChange={e => setTipo(e.target.value)} required><option value="">Seleccionar</option>{tipos.map(t => <option key={t}>{t}</option>)}</select>{seleccion && !tipos.length && <small>Este conductor no tiene tipos de licencia compatibles con este documento.</small>}</div>
    </>}
  </>;
  if (!esRegistro) return <FormularioDocumentoContratista clave={"gosst-conductores/" + seccion} registro={registro} valores={{ conductor: seleccion, tipoLicencia: tipo }} cancelar={cancelar} guardado={guardado}>{controles}</FormularioDocumentoContratista>;
  return <form onSubmit={enviar} className="space-y-4">{controles}
    {error && <p role="alert" className="nero-error">{error}</p>}<div className="nero-acciones"><button className="nero-boton" disabled={!opciones.length}>Guardar</button><button type="button" className="nero-boton nero-secundario" onClick={cancelar}>Cancelar</button></div>
  </form>;
}
