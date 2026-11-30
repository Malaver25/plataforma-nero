"use client";

import { AccionesModulo } from "./acciones-registro";
import { useId, useState, type ReactNode } from "react";
import { useModulosDemo, type Registro, type Valores } from "@/contexto/modulos-demo";
import { buscarSeccion, type Campo } from "@/modulos/catalogo";
import { catalogosDocumento } from "@/modulos/personas-pendientes";

// Sin formulario anidado ni nombres de campo: también se usa dentro del alta de documentos.
export function CampoInterno({ campo, valor, cambiar }: { campo: Campo; valor: string; cambiar: (valor: string) => void }) {
  const id = useId();
  const { opcionesCampo, registros } = useModulosDemo();
  const opciones = opcionesCampo(campo).filter(o => !registros.some(r => r.id === o.id && r.archivado) || valor.split("|").includes(o.id));
  return <div className="nero-campo"><label htmlFor={id}>{campo.etiqueta}{campo.requerido ? " *" : ""}</label>
    {campo.tipo === "casilla" ? <input id={id} type="checkbox" checked={valor === "si"} onChange={e => cambiar(e.target.checked ? "si" : "no")} /> : campo.referencia || campo.opciones ?
      <select id={id} multiple={campo.multiple} value={campo.multiple ? valor.split("|").filter(Boolean) : valor} onChange={e => cambiar(campo.multiple ? Array.from(e.target.selectedOptions).map(o => o.value).filter(Boolean).join("|") : e.target.value)}><option value="">Seleccionar</option>{opciones.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select> : campo.tipo === "area" ?
      <textarea id={id} rows={4} maxLength={5000} value={valor} onChange={e => cambiar(e.target.value)} /> :
      <input id={id} type={campo.tipo === "fecha" ? "date" : campo.tipo === "email" ? "email" : "text"} maxLength={5000} value={valor} onChange={e => cambiar(e.target.value)} />}
    {campo.multiple && <small>En computadora utiliza Ctrl/Cmd para seleccionar varias opciones.</small>}
  </div>;
}

export default function GestorPersonas({ seccionId, alGuardar, resultado }: { seccionId: string; alGuardar?: (r: { id: string; nombre: string }) => void; resultado?: (r: Registro) => ReactNode }) {
  const clave = "personas/" + seccionId;
  const seccion = buscarSeccion(clave)!;
  const { registros, guardar, archivar, opcionesCampo } = useModulosDemo();
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const [modo, setModo] = useState<"lista" | "editar" | "detalle">("lista");
  const [nombre, setNombre] = useState("");
  const [estado, setEstado] = useState(seccion.estados![0]);
  const [valores, setValores] = useState<Valores>({});
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("");
  const [filtroUsuario, setFiltroUsuario] = useState("");
  const [filtroResultado, setFiltroResultado] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [pagina, setPagina] = useState(1);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const id = useId();
  const propios = registros.filter(r => r.clave === clave);
  const actual = propios.find(r => r.id === seleccion);
  const analitica = seccionId.endsWith("-locales");
  const visibles = propios.filter(r => (r.nombre + " " + Object.values(r.valores).join(" ")).toLocaleLowerCase().includes(busqueda.toLocaleLowerCase()) && (!filtroEstado || (filtroEstado === "Desactivado" ? r.archivado : !r.archivado && r.estado === filtroEstado)) && (!filtroUsuario || r.valores.personas?.split("|").includes(filtroUsuario)) && (!filtroResultado || r.valores.resultado === filtroResultado) && (!desde || r.valores.fecha >= desde) && (!hasta || r.valores.fecha <= hasta));
  const total = Math.max(1, Math.ceil(visibles.length / 8)), pag = Math.min(pagina, total);
  function mostrar(c: Campo, r: Registro) { return c.referencia ? (r.valores[c.id] || "").split("|").map(v => opcionesCampo(c).find(o => o.id === v)?.nombre || "Sin asignar").join(", ") : c.tipo === "casilla" ? r.valores[c.id] === "si" ? "Sí" : "No" : r.valores[c.id] || "Sin completar"; }
  function editar(r?: Registro) { setSeleccion(r?.id || null); setNombre(r?.nombre || ""); setEstado(r?.estado || seccion.estados![0]); setValores({ ...r?.valores }); setModo("editar"); setError(""); setMensaje(""); }
  function guardarRegistro() {
    const respuesta = guardar(clave, { id: actual?.id, nombre, estado, valores, archivos: actual?.archivos || [] });
    setError(respuesta.error || "");
    if (respuesta.id) { setSeleccion(respuesta.id); setModo("detalle"); setMensaje("Guardado en la demostración de esta empresa."); alGuardar?.({ id: respuesta.id, nombre: nombre.trim() }); }
  }
  return <section className="my-4 rounded-lg border border-slate-200 p-4" aria-label={seccion.titulo}>
    <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-semibold">{seccion.titulo}</h3><button type="button" className="nero-boton" onClick={() => editar()}>Agregar {seccion.singular}</button></div>
    {mensaje && <p role="status" className="nero-exito">{mensaje}</p>}{error && <p role="alert" className="nero-error">{error}</p>}
    {modo === "editar" ? <div className="mt-4">
      <div className="nero-campo"><label htmlFor={id + "nombre"}>{seccionId === "preguntas-puestos" ? "Pregunta" : "Denominación"} *</label><input id={id + "nombre"} maxLength={160} value={nombre} onChange={e => setNombre(e.target.value)} /></div>
      {seccion.estados!.length > 1 && <CampoInterno campo={{ id: "estado", etiqueta: "Estado", opciones: seccion.estados }} valor={estado} cambiar={setEstado} />}
      <div className="grid gap-4 md:grid-cols-2">{seccion.campos?.map(c => <CampoInterno key={c.id} campo={c} valor={valores[c.id] || ""} cambiar={v => setValores({ ...valores, [c.id]: v })} />)}</div>
      <div className="nero-acciones"><button type="button" className="nero-boton" onClick={guardarRegistro}>Guardar registro</button><button type="button" className="nero-boton nero-secundario" onClick={() => { setModo("lista"); setError(""); }}>Cancelar</button></div>
    </div> : modo === "detalle" && actual ? <div className="mt-4"><h4 className="font-semibold">{actual.nombre}</h4><p>{actual.archivado ? "Desactivado" : actual.estado}</p><dl className="nero-detalle-grid">{seccion.campos?.map(c => <div key={c.id}><dt>{c.etiqueta}</dt><dd className="whitespace-pre-wrap">{mostrar(c, actual)}</dd></div>)}</dl>{resultado?.(actual)}<div className="nero-acciones"><button type="button" className="nero-boton" onClick={() => editar(actual)}>Editar registro</button><button type="button" className="nero-boton nero-secundario" onClick={() => { archivar(actual.id); setMensaje(actual.archivado ? "Registro reactivado." : "Registro desactivado; sus relaciones e historial se conservan."); }}>{actual.archivado ? "Reactivar" : "Desactivar"}</button><button type="button" className="nero-enlace" onClick={() => setModo("lista")}>Volver al listado</button></div></div> : <>
      <div className="my-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="nero-campo"><label htmlFor={id + "buscar"}>Buscar</label><input id={id + "buscar"} type="search" value={busqueda} onChange={e => { setBusqueda(e.target.value); setPagina(1); }} /></div>
        <div className="nero-campo"><label htmlFor={id + "estado"}>Estado</label><select id={id + "estado"} value={filtroEstado} onChange={e => { setFiltroEstado(e.target.value); setPagina(1); }}><option value="">Todos</option>{[...seccion.estados!, "Desactivado"].map(s => <option key={s}>{s}</option>)}</select></div>
        {analitica && <><CampoInterno campo={{ id: "usuario", etiqueta: "Usuario", referencia: "usuarios" }} valor={filtroUsuario} cambiar={v => { setFiltroUsuario(v); setPagina(1); }} /><CampoInterno campo={seccion.campos!.find(c => c.id === "resultado")!} valor={filtroResultado} cambiar={v => { setFiltroResultado(v); setPagina(1); }} /><CampoInterno campo={{ id: "desde", etiqueta: "Desde", tipo: "fecha" }} valor={desde} cambiar={v => { setDesde(v); setPagina(1); }} /><CampoInterno campo={{ id: "hasta", etiqueta: "Hasta", tipo: "fecha" }} valor={hasta} cambiar={v => { setHasta(v); setPagina(1); }} /></>}
      </div>
      {desde && hasta && desde > hasta && <p role="alert">La fecha inicial es posterior a la final.</p>}
      <div className="nero-tabla"><table><thead><tr><th>Denominación</th><th>Estado</th>{(seccion.campos || []).filter(c => c.tipo !== "area").slice(0, 4).map(c => <th key={c.id}>{c.etiqueta}</th>)}<th>Acciones</th></tr></thead><tbody>{visibles.slice((pag - 1) * 8, pag * 8).map(r => <tr key={r.id}><td><button type="button" className="nero-enlace" onClick={() => { setSeleccion(r.id); setModo("detalle"); }}>{r.nombre}</button></td><td><span className="nero-estado" data-estado={r.estado}>{r.archivado ? "Desactivado" : r.estado}</span></td>{(seccion.campos || []).filter(c => c.tipo !== "area").slice(0, 4).map(c => <td key={c.id}>{mostrar(c, r)}</td>)}<td><AccionesModulo registro={r} editar={() => editar(r)} /></td></tr>)}</tbody></table></div>
      {!visibles.length && <p className="nero-vacio">No hay registros que mostrar.</p>}
      <div className="nero-paginacion"><span>{visibles.length} registros · Página {pag} de {total}</span><div><button type="button" disabled={pag <= 1} onClick={() => setPagina(pag - 1)}>Anterior</button><button type="button" disabled={pag >= total} onClick={() => setPagina(pag + 1)}>Siguiente</button></div></div>
    </>}
  </section>;
}

export function SelectorCatalogo({ catalogo, valores, cambiar, requerido = false }: { catalogo: string; valores: Valores; cambiar: (id: string, valor: string) => void; requerido?: boolean }) {
  const { registros } = useModulosDemo();
  const id = useId();
  const { campo, etiqueta } = catalogosDocumento[catalogo];
  const seleccion = valores[campo + "Catalogo"] || (valores[campo] ? "historico" : "");
  const opciones = registros.filter(r => r.clave === "personas/" + catalogo && (!r.archivado || r.id === seleccion));
  function elegir(r: { id: string; nombre: string }) { cambiar(campo, r.nombre); cambiar(campo + "Catalogo", r.id); }
  return <div className="my-4"><div className="nero-campo"><label htmlFor={id}>{etiqueta}{requerido ? " *" : ""}</label><select id={id} required={requerido} value={seleccion} onChange={e => {
    if (e.target.value === "historico") return;
    elegir(opciones.find(r => r.id === e.target.value) || { id: "", nombre: "" });
  }}><option value="">Seleccionar</option>{seleccion === "historico" && <option value="historico">{valores[campo]} (valor histórico)</option>}{opciones.map(r => <option value={r.id} key={r.id}>{r.nombre}{r.archivado ? " (desactivado; valor histórico)" : ""}</option>)}</select><input type="hidden" name={campo} value={valores[campo] || ""} /></div>
    <details><summary className="nero-enlace cursor-pointer">Administrar {catalogo === "tipos-planes" ? "tipos de planes" : catalogo === "tipos-personal" ? "tipos de documentos" : "clasificaciones"}</summary><p className="nero-texto-secundario">Catálogo propio de esta empresa. Al guardar se selecciona el valor; desactivarlo conserva sus usos anteriores.</p><GestorPersonas seccionId={catalogo} alGuardar={elegir} /></details>
  </div>;
}
