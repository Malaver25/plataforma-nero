"use client";

import { useId, useState, type FormEvent } from "react";
import { useDemo } from "@/contexto/demostracion";
import { useModulosDemo, type Registro, type Valores } from "@/contexto/modulos-demo";
import { camposVehiculo, claveVehiculo, filtrarVehiculos, mesesVehiculo } from "@/modulos/vehiculos-contratistas";
import { modulos } from "@/modulos/catalogo";
import { fechaValida } from "@/modulos/vigencia-documental";
import { AccionesRegistro, DetalleDatos, ModalRegistro } from "./acciones-registro";
import CamposFormulario from "./campos-formulario";
import { SelectorBuscable } from "./selector-buscable";
import { FiltrosDocumentales, IndicadoresDocumento, type FiltroDocumental } from "./documentacion-compartida";
import { FormularioDocumentoContratista } from "./formulario-documento-contratista";
import { useFechaActual } from "./fecha-actual";

const filtroVacio: FiltroDocumental = { busqueda: "", evaluacion: "", vigencia: "", desde: "", hasta: "" };
export default function VehiculosContratistas({ seccion }: { seccion: string }) {
  const { registros, eliminar } = useModulosDemo();
  const { usuarios, usuarioActual, empresaActual, puestos } = useDemo();
  const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
  const permisos = puestos.find(p => p.id === usuario?.puestoId && p.empresaId === empresaActual)?.permisos;
  const nivel = permisos?.["gosst-vehiculos/" + seccion] || permisos?.["gosst-vehiculos"];
  const editar = usuario?.rol === "Administrador" || (usuario?.rol === "Operador" && ["Edición", "Revisión", "Aprobación"].includes(nivel || ""));
  const esRegistro = seccion === "registro", trec = seccion === "poliza-trec";
  const titulo = modulos.find(m => m.id === "gosst-vehiculos")!.secciones.find(s => s.id === seccion)!.titulo;
  const [editor, setEditor] = useState<{ registro?: Registro } | null>(null);
  const [filtro, setFiltro] = useState(filtroVacio), [borrador, setBorrador] = useState(filtroVacio);
  const [pagina, setPagina] = useState(1);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const id = useId(), hoy = useFechaActual();
  const propios = registros.filter(r => r.clave === "gosst-vehiculos/" + seccion && !r.archivado);
  const filtrados = filtrarVehiculos(registros, seccion, filtro, hoy);
  const paginas = Math.max(1, Math.ceil(filtrados.length / 10)), actual = Math.min(pagina, paginas);
  const vehiculoDe = (r: Registro) => esRegistro ? r : registros.find(v => v.id === r.valores.vehiculo && v.clave === claveVehiculo);
  function detalle(r: Registro) {
    const vehiculo = vehiculoDe(r);
    return { Placa: vehiculo?.valores.placa || "Sin asociación disponible", Tipo: vehiculo?.valores.tipo, Marca: vehiculo?.valores.marca, "Año de fabricación": vehiculo?.valores.anio, Detalle: vehiculo?.valores.detalle, "Proyecto asignado": registros.find(p => p.id === vehiculo?.valores.proyecto)?.nombre || "Sin proyecto", ...(!esRegistro ? { Código: r.valores.codigo, "Inicio de vigencia": r.valores.inicioVigencia, "Fin de vigencia": r.valores.finVigencia, "Fecha de registro": r.valores.fechaRegistro, Evaluación: r.estado, "Fecha de evaluación": r.valores.fechaEvaluacion || "Sin evaluar", Observaciones: r.valores.observaciones || "Sin observaciones", Archivos: r.archivos } : {}), Historial: r.historial };
  }
  function aplicar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if ((borrador.desde && !fechaValida(borrador.desde)) || (borrador.hasta && !fechaValida(borrador.hasta)) || (borrador.desde && borrador.hasta && borrador.desde > borrador.hasta)) { setError("Revisa el intervalo de fechas de registro."); return; }
    setFiltro({ ...borrador }); setPagina(1); setError("");
  }
  return <section className="nero-tarjeta"><h1>{titulo}</h1><p className="nero-texto-secundario">Demostración. Las vigencias son parámetros demo, no reglas legales universales. Registrar no aprueba documentos ni habilita vehículos.</p>
    {trec && <p role="status">Póliza TREC: formulario pendiente de confirmación. Se conservan listado, búsqueda, filtros y consulta de registros disponibles.</p>}
    {mensaje && <p role="status">{mensaje}</p>}{editar && !trec && <button className="nero-boton" onClick={() => setEditor({})}>{esRegistro ? "Registrar vehículo/maquinaria" : "Registrar documento"}</button>}
    {esRegistro ? <div className="nero-campo"><label htmlFor={id + "buscar"}>Buscar por placa</label><input type="search" id={id + "buscar"} value={filtro.busqueda} onChange={e => { setFiltro({ ...filtro, busqueda: e.target.value }); setPagina(1); }} /></div> : <form onSubmit={aplicar} className="my-4 space-y-3"><FiltrosDocumentales etiquetaBusqueda="Buscar por placa" valor={borrador} cambiar={setBorrador} evaluaciones={[...new Set(["Pendiente de evaluación", ...propios.map(r => r.estado)])]} fechasRegistro />{error && <p role="alert" className="nero-error">{error}</p>}<div className="nero-acciones"><button className="nero-boton">Aplicar</button><button type="button" className="nero-boton nero-secundario" onClick={() => { setBorrador({ ...filtro }); setError(""); }}>Cancelar</button></div></form>}
    <div className="overflow-x-auto"><table className="nero-tabla"><thead><tr>{(esRegistro ? ["Placa", "Tipo", "Marca", "Año de fabricación", "Detalle", "Proyecto asignado", "Acciones"] : ["Código", "Vehículo/Maquinaria", "Placa", "Vigencia", "Evidencia", "Fecha de registro", "Evaluación", "Observaciones", "Acciones"]).map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{filtrados.slice((actual - 1) * 10, actual * 10).map(r => <tr key={r.id}>
      {esRegistro ? <><td>{r.valores.placa}</td><td>{r.valores.tipo}</td><td>{r.valores.marca}</td><td>{r.valores.anio}</td><td>{r.valores.detalle}</td><td>{registros.find(p => p.id === r.valores.proyecto)?.nombre}</td></> : <><td>{r.valores.codigo}</td><td>{vehiculoDe(r)?.valores.tipo} · {vehiculoDe(r)?.valores.marca}</td><td>{vehiculoDe(r)?.valores.placa || "Sin asociación disponible"}</td><td>{r.valores.inicioVigencia} — {r.valores.finVigencia}<IndicadoresDocumento evaluacion={r.estado} inicio={r.valores.inicioVigencia || ""} fin={r.valores.finVigencia || ""} /></td><td><DetalleDatos datos={Object.fromEntries(r.archivos.map((f, i) => [(i < Number(r.valores.evidencias ?? r.archivos.length) ? "Evidencia " : "Comprobante de pago ") + (i + 1), f]))} /></td><td>{r.valores.fechaRegistro}</td><td>{r.estado}</td><td>{r.valores.observaciones || "Sin observaciones"}</td></>}
      <td><AccionesRegistro nombre={esRegistro ? r.valores.placa : `${r.valores.codigo || titulo} · ${vehiculoDe(r)?.valores.placa || ""}`} detalle={<DetalleDatos datos={detalle(r)} />} editar={!trec && editar && (esRegistro || r.estado === "Pendiente de evaluación") ? () => setEditor({ registro: r }) : undefined} eliminar={usuario?.rol === "Administrador" ? () => eliminar(r.id) : undefined} /></td>
    </tr>)}</tbody></table></div>{!filtrados.length && <p>No hay registros que coincidan con los filtros.</p>}
    <div className="nero-acciones"><span>{filtrados.length} de {propios.length} registros · Página {actual} de {paginas}</span><button className="nero-boton nero-secundario" disabled={actual <= 1} onClick={() => setPagina(actual - 1)}>Anterior</button><button className="nero-boton nero-secundario" disabled={actual >= paginas} onClick={() => setPagina(actual + 1)}>Siguiente</button></div>
    {editor && !trec && <ModalRegistro tituloId={id} cerrar={() => setEditor(null)}><h2 id={id}>{titulo}</h2><EditorVehiculo seccion={seccion} registro={editor.registro} cancelar={() => setEditor(null)} guardado={() => { setEditor(null); setMensaje(esRegistro ? "Vehículo guardado en demo." : "Documento guardado, pendiente de evaluación."); }} /></ModalRegistro>}
  </section>;
}

function EditorVehiculo({ seccion, registro, cancelar, guardado }: { seccion: string; registro?: Registro; cancelar: () => void; guardado: () => void }) {
  const { registros, guardar } = useModulosDemo();
  const [valores, setValores] = useState<Valores>({ ...registro?.valores });
  const [error, setError] = useState("");
  const vehiculos = registros.filter(r => r.clave === claveVehiculo && !r.archivado);
  const proyectos = registros.filter(r => r.clave === "gosst-proyectos/proyectos" && (!r.archivado || r.id === valores.proyecto));
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const resultado = guardar(claveVehiculo, { id: registro?.id, nombre: valores.placa || "", estado: "Registrado", valores, archivos: registro?.archivos || [] });
    if (resultado.error) setError(resultado.error); else guardado();
  }
  if (seccion !== "registro") return <FormularioDocumentoContratista clave={"gosst-vehiculos/" + seccion} registro={registro} valores={{ vehiculo: valores.vehiculo || "" }} mesesIniciales={mesesVehiculo(seccion)} comprobante={seccion === "poliza-todo-riesgo"} limitarFin cancelar={cancelar} guardado={guardado}>
    <SelectorBuscable etiqueta="Vehículo/Maquinaria (placa)" nombre="vehiculo" requerido minimoBusqueda={3} opciones={vehiculos.map(v => ({ id: v.id, nombre: v.valores.placa }))} seleccion={valores.vehiculo ? [valores.vehiculo] : []} cambiar={s => setValores({ ...valores, vehiculo: s[0] || "" })} />
    {!vehiculos.length && <p>Registra primero un vehículo o maquinaria.</p>}
  </FormularioDocumentoContratista>;
  return <form onSubmit={enviar} className="space-y-4"><CamposFormulario campos={camposVehiculo.filter(c => c.id !== "proyecto")} valores={valores} cambiar={(campo, valor) => setValores(v => ({ ...v, [campo]: valor }))} /><SelectorBuscable etiqueta="Proyecto asignado" nombre="proyecto" requerido opciones={proyectos} seleccion={valores.proyecto ? [valores.proyecto] : []} cambiar={s => setValores({ ...valores, proyecto: s[0] || "" })} />{error && <p role="alert" className="nero-error">{error}</p>}<div className="nero-acciones"><button className="nero-boton">Guardar</button><button type="button" className="nero-boton nero-secundario" onClick={cancelar}>Cancelar</button></div></form>;
}
