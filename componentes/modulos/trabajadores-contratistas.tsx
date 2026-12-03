"use client";

import { useSearchParams } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { useDemo } from "@/contexto/demostracion";
import { useModulosDemo, type Registro, type Valores } from "@/contexto/modulos-demo";
import { catalogoTrabajadores, claveTrabajador, camposTrabajador, duracionesTrabajador, edadTrabajador, ids, riesgosTrabajador, type TrabajadorVista } from "@/modulos/trabajadores-contratistas";
import { modulos } from "@/modulos/catalogo";
import { estadoVigencia } from "@/modulos/vigencia-documental";
import { celdaCsv } from "@/modulos/proyectos-contratistas";
import { AccionesRegistro, DetalleDatos, ModalRegistro } from "./acciones-registro";
import { SelectorBuscable } from "./selector-buscable";
import { ArchivosDemo } from "./archivos-demo";
import CamposFormulario from "./campos-formulario";
import { CamposVigencia, FiltrosDocumentales, IndicadoresDocumento, type FiltroDocumental } from "./documentacion-compartida";
import { useFechaActual } from "./fecha-actual";
import { descargar } from "./pantalla-modulo";

export default function TrabajadoresContratistas({ seccion }: { seccion: string }) {
  const { registros, eliminar } = useModulosDemo();
  const { usuarios, empresaActual, usuarioActual, puestos, empresas } = useDemo();
  const hoy = useFechaActual();
  const id = useId();
  const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
  const permisos = puestos.find(p => p.id === usuario?.puestoId && p.empresaId === empresaActual)?.permisos;
  const permiso = permisos?.["gosst-trabajadores/" + seccion] || permisos?.["gosst-trabajadores"];
  const editar = usuario?.rol === "Administrador" || (usuario?.rol === "Operador" && ["Edición", "Revisión", "Aprobación"].includes(permiso || ""));
  const personas = catalogoTrabajadores(registros, usuarios, empresaActual);
  const parametros = useSearchParams();
  const solicitado = parametros.get("registrar");
    const [formulario, setFormulario] = useState<{ inicial?: string; persona?: TrabajadorVista; documento?: Registro } | null>(() => editar && seccion !== "registro" && solicitado && registros.some(r => !r.archivado && r.clave === claveTrabajador && r.id === solicitado) ? { inicial: solicitado } : null);
  const [filtro, setFiltro] = useState<FiltroDocumental>({ busqueda: "", evaluacion: "", vigencia: "", actividad: "", desde: "", hasta: "" });
  const [pagina, setPagina] = useState(1);
  const [mensaje, setMensaje] = useState("");
  const titulo = modulos.find(m => m.id === "gosst-trabajadores")!.secciones.find(s => s.id === seccion)!.titulo;
  const empresa = empresas.find(e => e.id === empresaActual)?.razonSocial || empresaActual;
  const normal = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
  const coincide = (p: TrabajadorVista) => normal(p.nombre + " " + (p.valores.numeroDocumento || "")).includes(normal(filtro.busqueda));
  const visibles = personas.filter(p => coincide(p) && (!filtro.actividad || p.estado === filtro.actividad));
  const documentos = registros.filter(r => r.clave === "gosst-trabajadores/" + seccion && !r.archivado).filter(r => {
    const asociados = personas.filter(p => ids(r.valores.trabajadores).includes(p.id));
    return asociados.some(p => coincide(p) && (!filtro.actividad || p.estado === filtro.actividad)) && (!filtro.evaluacion || filtro.evaluacion === r.estado) && (!filtro.vigencia || estadoVigencia(r.valores.inicioVigencia, r.valores.finVigencia, hoy) === filtro.vigencia) && (!filtro.desde || r.valores.fechaRegistro?.slice(0, 10) >= filtro.desde) && (!filtro.hasta || r.valores.fechaRegistro?.slice(0, 10) <= filtro.hasta);
  });
  const total = seccion === "registro" ? visibles.length : documentos.length;
  const actual = Math.min(pagina, Math.max(1, Math.ceil(total / 10)));
  const paginaDe = <T,>(lista: T[]) => lista.slice((actual - 1) * 10, actual * 10);
  function detallesPersona(p: TrabajadorVista): Record<string, string | undefined> {
    return { ...Object.fromEntries(camposTrabajador.filter(c => c.id !== "proyectos").map(c => [c.etiqueta, c.id === "persona" ? usuarios.find(u => u.id === p.valores.persona)?.nombre || "Sin vínculo" : c.id === "puesto" ? puestos.find(v => v.id === p.valores.puesto && v.empresaId === empresaActual)?.nombre || "Sin puesto" : p.valores[c.id]])), Conductor: registros.some(r => r.clave === "gosst-conductores/registro" && !r.archivado && r.valores.trabajador === p.id) ? "Sí" : "No", Empresa: empresa, Estado: p.estado, Edad: edadTrabajador(p.valores.nacimiento || "", hoy), Proyectos: registros.filter(r => r.clave === "gosst-proyectos/proyectos" && ids(r.valores.trabajadores).includes(p.id)).map(r => r.nombre).join(", ") };
  }
  function detallesDocumento(r: Registro) { return { Código: r.valores.codigo, Trabajadores: personas.filter(p => ids(r.valores.trabajadores).includes(p.id)).map(p => p.nombre).join(", "), "Fecha de registro": r.valores.fechaRegistro, "Inicio de vigencia": r.valores.inicioVigencia, "Fin de vigencia": r.valores.finVigencia, "Tipo Certificado": r.valores.tipoCertificado, Detalle: r.valores.detalle, Evaluación: r.estado, "Fecha de evaluación": r.valores.fechaEvaluacion || "Sin evaluar", Observaciones: r.valores.observaciones, Archivos: r.archivos, Historial: r.historial }; }
  return <section className="nero-tarjeta"><h1>{titulo}</h1><p className="nero-texto-secundario">Demostración. La asignación y la vigencia documental no equivalen a habilitación de acceso.</p>
    {mensaje && <p role="status">{mensaje}</p>}
    <div className="nero-acciones">{editar && <button className="nero-boton" onClick={() => setFormulario({})}>{seccion === "registro" ? "Registrar trabajador" : "Registrar documento"}</button>}
      {seccion === "registro" && <><button className="nero-boton nero-secundario" disabled title="Plantilla y reglas de importación pendientes de especificación">Importar trabajadores (pendiente)</button><button className="nero-boton nero-secundario" disabled={!visibles.length} onClick={() => {
        const filas = [["CONSOLIDADO DE DEMOSTRACIÓN — NO ACREDITA HABILITACIÓN"], ["Nombre", "Tipo de documento", "Número", "Estado", "Empresa", "Puesto", "Edad", "Trabajos de alto riesgo"], ...visibles.map(p => [p.nombre, p.valores.tipoDocumento || "", p.valores.numeroDocumento || "", p.estado, empresa, String(detallesPersona(p)["Puesto de trabajo"] || ""), edadTrabajador(p.valores.nacimiento || "", hoy), p.valores.altoRiesgo || ""])];
        descargar(new Blob(["\uFEFF" + filas.map(f => f.map(celdaCsv).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }), "DEMO-trabajadores.csv");
      }}>Consolidado de trabajadores</button></>}
      {seccion === "cargo-reglamento" && <><button disabled className="nero-boton nero-secundario" title="Archivo no suministrado">Cargo del reglamento (no disponible)</button><button disabled className="nero-boton nero-secundario" title="Archivo no suministrado">Reglamento del cliente (no disponible)</button></>}
    </div>
    {seccion === "registro" ? <div className="nero-form-grid"><div className="nero-campo"><label htmlFor={id + "buscar"}>Buscar nombre, apellido o documento</label><input id={id + "buscar"} type="search" value={filtro.busqueda} onChange={e => { setFiltro({ ...filtro, busqueda: e.target.value }); setPagina(1); }} /></div><div className="nero-campo"><label htmlFor={id + "estado"}>Mostrar trabajadores</label><select id={id + "estado"} value={filtro.actividad} onChange={e => { setFiltro({ ...filtro, actividad: e.target.value }); setPagina(1); }}><option value="">Todos</option><option value="Activo">Solo activos</option><option value="Inactivo">Solo inactivos</option></select></div></div> : <FiltrosDocumentales trabajadores valor={filtro} evaluaciones={[...new Set(registros.filter(r => r.clave === "gosst-trabajadores/" + seccion).map(r => r.estado))]} cambiar={v => { setFiltro(v); setPagina(1); }} />}
    {filtro.desde && filtro.hasta && filtro.desde > filtro.hasta && <p role="alert">La fecha desde no puede ser posterior a hasta.</p>}
    <div className="overflow-x-auto"><table className="nero-tabla"><thead><tr>{(seccion === "registro" ? ["Trabajador", "Documento", "Estado", "Empresa", "Puesto de trabajo", "Edad", "Acciones"] : ["Código", "Fecha de registro", "Trabajadores", "Vigencia", "Evidencias", "Evaluación", "Fecha de evaluación", "Observaciones / Detalle", "Acciones"]).map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>
      {seccion === "registro" ? paginaDe(visibles).map(p => <tr key={p.id}><td>{p.nombre}{!p.registro && <small>Vinculado a Personas; ficha laboral por completar</small>}</td><td>{p.valores.tipoDocumento} {p.valores.numeroDocumento || "Sin registrar"}</td><td><span className="nero-estado">{p.estado}</span></td><td>{empresa}</td><td>{String(detallesPersona(p)["Puesto de trabajo"] || "Sin puesto")}</td><td>{edadTrabajador(p.valores.nacimiento || "", hoy) || "Sin registrar"}</td><td><AccionesRegistro nombre={p.nombre} detalle={<DetalleDatos datos={detallesPersona(p)} />} editar={editar ? () => setFormulario({ persona: p }) : undefined} eliminar={p.registro && usuario?.rol === "Administrador" ? () => eliminar(p.id) : undefined} /></td></tr>) : paginaDe(documentos).map(r => <tr key={r.id}><td>{r.valores.codigo}</td><td>{r.valores.fechaRegistro}</td><td>{ids(r.valores.trabajadores).length} trabajador(es)<ul>{personas.filter(p => ids(r.valores.trabajadores).includes(p.id)).map(p => <li key={p.id}>{p.nombre} · {p.estado}</li>)}</ul></td><td>{seccion === "hoja-vida" ? "No aplica" : <>{r.valores.inicioVigencia} — {r.valores.finVigencia}<IndicadoresDocumento evaluacion={r.estado} inicio={r.valores.inicioVigencia} fin={r.valores.finVigencia} /></>}</td><td><DetalleDatos datos={Object.fromEntries(r.archivos.map((f, i) => [(i < Number(r.valores.evidencias) ? "Evidencia " : i < Number(r.valores.evidencias) + Number(r.valores.auxiliares) ? "Auxiliar " : "Comprobante de pago ") + (i + 1), f]))} /></td><td>{r.estado}</td><td>{r.valores.fechaEvaluacion || "Sin evaluar"}</td><td>{r.valores.observaciones || "Sin observaciones"}<p>{r.valores.detalle}</p></td><td><AccionesRegistro nombre={r.nombre} detalle={<DetalleDatos datos={detallesDocumento(r)} />} editar={editar && r.estado === "Pendiente de evaluación" ? () => setFormulario({ documento: r }) : undefined} eliminar={usuario?.rol === "Administrador" ? () => eliminar(r.id) : undefined} /></td></tr>)}
    </tbody></table></div>{!total && <p>No hay registros que coincidan con los filtros.</p>}
    <div className="nero-acciones"><span>{total} registros · Página {actual} de {Math.max(1, Math.ceil(total / 10))}</span><button className="nero-boton nero-secundario" disabled={actual <= 1} onClick={() => setPagina(actual - 1)}>Anterior</button><button className="nero-boton nero-secundario" disabled={actual * 10 >= total} onClick={() => setPagina(actual + 1)}>Siguiente</button></div>
    {formulario && <ModalRegistro tituloId={id} cerrar={() => setFormulario(null)}><h2 id={id}>{titulo}</h2>{seccion === "registro" ? <FormularioTrabajador persona={formulario.persona} empresa={empresa} cerrar={() => setFormulario(null)} guardado={() => { setFormulario(null); setMensaje("Trabajador y asignaciones guardados en demo."); }} /> : <FormularioDocumentoTrabajador inicial={formulario.inicial} seccion={seccion} registro={formulario.documento} cerrar={() => setFormulario(null)} guardado={() => { setFormulario(null); setMensaje("Documento guardado, pendiente de evaluación."); }} />}</ModalRegistro>}
  </section>;
}

function FormularioTrabajador({ persona, empresa, cerrar, guardado }: { persona?: TrabajadorVista; empresa: string; cerrar: () => void; guardado: () => void }) {
  const { registros, guardar } = useModulosDemo();
  const { usuarios, empresaActual } = useDemo();
  const proyectos = registros.filter(r => r.clave === "gosst-proyectos/proyectos");
  const proyectosPersona = (id: string) => proyectos.filter(r => ids(r.valores.trabajadores).includes(id)).map(r => r.id).join("|");
  const [valores, setValores] = useState<Valores>({ prevencionista: "No", ...persona?.valores, proyectos: persona ? proyectosPersona(persona.id) : "", nombre: persona?.valores.nombre || persona?.nombre || "", apellidos: persona?.valores.apellidos || "" });
  const [estado, setEstado] = useState(persona?.estado || "Activo");
  const [riesgos, setRiesgos] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const hoy = useFechaActual();
  const id = useId();
  const cambiar = (campo: string, valor: string) => setValores(v => ({ ...v, [campo]: valor }));
  const opcionesPersonas = usuarios.filter(u => u.empresaId === empresaActual && !registros.some(r => r.clave === claveTrabajador && r.valores.persona === u.id && r.id !== persona?.id));
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const resultado = guardar(claveTrabajador, { id: persona?.registro?.id, nombre: `${valores.nombre.trim()} ${valores.apellidos.trim()}`, estado, valores, archivos: persona?.registro?.archivos || [] });
    if (resultado.error) setError(resultado.error); else guardado();
  }
  return <form onSubmit={enviar}>
    {persona?.registro?.valores.persona ? <p>Persona vinculada: {usuarios.find(u => u.id === valores.persona)?.nombre}. El vínculo se conserva.</p> : <SelectorBuscable nombre="persona" etiqueta="Vincular con Personas (opcional)" opciones={opcionesPersonas} seleccion={ids(valores.persona)} cambiar={seleccion => {
      const usuario = opcionesPersonas.find(u => u.id === seleccion[0]);
      setValores(v => ({ ...v, persona: usuario?.id || "", nombre: usuario?.nombre || v.nombre, puesto: usuario?.puestoId || v.puesto, proyectos: usuario ? proyectosPersona(usuario.id) : v.proyectos }));
    }} />}
    <CamposFormulario campos={camposTrabajador.filter(c => !["persona", "proyectos", "altoRiesgo"].includes(c.id))} valores={valores} cambiar={cambiar} />
    <div className="nero-form-grid"><div className="nero-campo"><label htmlFor={id + "empresa"}>Empresa</label><input id={id + "empresa"} readOnly value={empresa} /></div><div className="nero-campo"><label htmlFor={id + "edad"}>Edad calculada</label><input id={id + "edad"} readOnly value={edadTrabajador(valores.nacimiento || "", hoy)} /></div><div className="nero-campo"><label htmlFor={id + "estado"}>Estado</label><select id={id + "estado"} value={estado} onChange={e => setEstado(e.target.value)}><option>Activo</option><option>Inactivo</option></select></div></div>
    <SelectorBuscable nombre="proyectos" etiqueta="Proyecto asignado" multiple opciones={proyectos.filter(p => !p.archivado || ids(valores.proyectos).includes(p.id))} seleccion={ids(valores.proyectos)} cambiar={s => cambiar("proyectos", s.join("|"))} />
    <button type="button" className="nero-boton nero-secundario" onClick={() => setRiesgos(ids(valores.altoRiesgo))}>Seleccionar trabajos de alto riesgo</button><p>{ids(valores.altoRiesgo).join(", ") || "Sin trabajos de alto riesgo asignados"}</p>
    {riesgos && <ModalRegistro tituloId={id + "riesgos"} cerrar={() => setRiesgos(null)}><h3 id={id + "riesgos"}>Trabajos de alto riesgo</h3><SelectorBuscable etiqueta="Trabajos de alto riesgo" nombre="riesgos" multiple opciones={riesgosTrabajador.map(nombre => ({ id: nombre, nombre }))} seleccion={riesgos} cambiar={setRiesgos} /><div className="nero-acciones"><button type="button" className="nero-boton" onClick={() => { cambiar("altoRiesgo", riesgos.join("|")); setRiesgos(null); }}>Aplicar selección</button><button type="button" className="nero-boton nero-secundario" onClick={() => setRiesgos(null)}>Cancelar</button></div></ModalRegistro>}
    {error && <p role="alert" className="nero-error">{error}</p>}<div className="nero-acciones"><button className="nero-boton">Guardar</button><button type="button" className="nero-boton nero-secundario" onClick={cerrar}>Cancelar</button></div>
  </form>;
}

function FormularioDocumentoTrabajador({ inicial, seccion, registro, cerrar, guardado }: { inicial?: string; seccion: string; registro?: Registro; cerrar: () => void; guardado: () => void }) {
  const { registros, guardar } = useModulosDemo();
  const [valores, setValores] = useState<Valores>({ trabajadores: inicial || "", meses: ["cargo-reglamento", "epp"].includes(seccion) ? "12" : "1", ...registro?.valores });
  const [actividad, setActividad] = useState(seccion === "inducciones-sst" ? "Activo" : "");
  const cantidad = Number(registro?.valores.evidencias || 0), auxiliares = Number(registro?.valores.auxiliares || 0);
  const [evidencias, setEvidencias] = useState<File[]>(registro?.archivos.slice(0, cantidad) || []);
  const [auxiliar, setAuxiliar] = useState<File[]>(registro?.archivos.slice(cantidad, cantidad + auxiliares) || []);
  const [pago, setPago] = useState<File[]>(registro?.archivos.slice(cantidad + auxiliares) || []);
  const [error, setError] = useState("");
  const id = useId();
  const multiple = !["hoja-vida", "capacitacion-alto-riesgo"].includes(seccion);
  const trabajadores = registros.filter(r => r.clave === claveTrabajador);
  const visibles = trabajadores.filter(r => !actividad || r.estado === actividad);
  const seleccion = ids(valores.trabajadores);
  const cambiar = (campo: string, valor: string) => setValores(v => ({ ...v, [campo]: valor }));
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const resultado = guardar("gosst-trabajadores/" + seccion, { id: registro?.id, nombre: seccion + " · " + seleccion.map(id => trabajadores.find(t => t.id === id)?.nombre).join(", "), estado: "Pendiente de evaluación", valores: { ...valores, evidencias: String(evidencias.length), auxiliares: String(auxiliar.length), pagos: String(pago.length) }, archivos: [...evidencias, ...auxiliar, ...pago] });
    if (resultado.error) setError(resultado.error); else guardado();
  }
  return <form onSubmit={enviar}>
    {!trabajadores.length && <p>Completa primero una ficha en Registro de trabajadores.</p>}
    <div className="nero-campo"><label htmlFor={id + "actividad"}>Mostrar trabajadores</label><select id={id + "actividad"} value={actividad} onChange={e => setActividad(e.target.value)}><option value="">Todos</option><option value="Activo">Solo activos</option><option value="Inactivo">Solo inactivos</option></select></div>
    {multiple && <div className="nero-acciones"><button type="button" className="nero-enlace" onClick={() => cambiar("trabajadores", [...new Set([...seleccion, ...visibles.map(r => r.id)])].join("|"))}>Seleccionar todos los trabajadores del filtro</button><button type="button" className="nero-enlace" onClick={() => cambiar("trabajadores", "")}>Deseleccionar todos</button></div>}
    <SelectorBuscable etiqueta={multiple ? "Trabajadores" : "Trabajador"} nombre="trabajadores" multiple={multiple} requerido opciones={trabajadores} filtrar={id => visibles.some(r => r.id === id)} seleccion={seleccion} cambiar={s => cambiar("trabajadores", s.join("|"))} />
    {seccion === "capacitacion-alto-riesgo" && <><p>Catálogo de Tipo Certificado y demás plazos pendientes de confirmar. Se admite texto libre en la demostración y únicamente el plazo inicial confirmado de un mes.</p><div className="nero-campo"><label htmlFor={id + "tipo"}>Tipo Certificado (texto provisional)</label><input id={id + "tipo"} required maxLength={160} value={valores.tipoCertificado || ""} onChange={e => cambiar("tipoCertificado", e.target.value)} /></div></>}
    {seccion !== "hoja-vida" && <CamposVigencia inicio={valores.inicioVigencia || ""} meses={valores.meses} opciones={["sctr", "inducciones-sst"].includes(seccion) ? duracionesTrabajador : undefined} duracionFija={["epp", "cargo-reglamento", "capacitacion-alto-riesgo"].includes(seccion)} finEditable={["sctr", "inducciones-sst", "capacitacion-alto-riesgo"].includes(seccion)} finGuardado={valores.finVigencia || ""} cambiar={v => setValores(actual => ({ ...actual, inicioVigencia: v.inicio, meses: v.meses, finVigencia: v.fin }))} />}
    <ArchivosDemo etiqueta="Evidencia" archivos={evidencias} cambiar={setEvidencias} error={setError} />
    {seccion === "sctr" && <><ArchivosDemo etiqueta="Evidencia auxiliar (opcional)" archivos={auxiliar} cambiar={setAuxiliar} error={setError} /><ArchivosDemo etiqueta="Comprobante de pago" archivos={pago} cambiar={setPago} error={setError} /><p>Máximo cinco archivos en total por envío.</p></>}
    {["hoja-vida", "epp"].includes(seccion) && <div className="nero-campo"><label htmlFor={id + "detalle"}>{seccion === "epp" ? "Descripción" : "Detalle"}</label><textarea id={id + "detalle"} maxLength={5000} value={valores.detalle || ""} onChange={e => cambiar("detalle", e.target.value)} /></div>}
    {error && <p role="alert" className="nero-error">{error}</p>}<div className="nero-acciones"><button className="nero-boton" disabled={!trabajadores.length}>{seccion === "sctr" ? "Enviar" : "Guardar"}</button><button type="button" className="nero-boton nero-secundario" onClick={cerrar}>Cancelar</button></div>
  </form>;
}
