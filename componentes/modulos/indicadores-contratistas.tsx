"use client";
import { Carga } from "@/componentes/estructura/skeleton";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useDemo } from "@/contexto/demostracion";
import { useModulosDemo } from "@/contexto/modulos-demo";
import { analizar, coincide, grupos, niveles, plazo, tipos, type Nivel } from "@/modulos/indicadores-contratistas";
import { ModalRegistro } from "./acciones-registro";
import { useFechaActual } from "./fecha-actual";
import { descargar } from "./pantalla-modulo";

const columnas = ["Código del proyecto", "Título del proyecto", "Contratista asignada", "Documentación a nivel empresa", "Documentación a nivel proyecto", "Documentación a nivel trabajador", "Porcentaje de cumplimiento"];
const docCols = ["Recurso", "Identificador", "Tipo documental", "Estado de evaluación", "Vigencia", "Vencimiento", "Observaciones"];
const reportes = ["Informe general de la Contratista", "Documentos próximos a vencerse por nivel"];
const vistas = ["Trabajador", "Vehículo/Maquinaria", "Equipo/Herramienta"] as const;
const preferencia = "aytana-contratistas-dias-vencimiento";
type Documento = ReturnType<typeof analizar>["documentos"][number];
const celdas = (d: Documento) => [d.registro?.valores.razonSocial || d.recurso.nombre, d.recurso.codigo, d.tipo.titulo, d.estado, d.registro ? d.vigencia : "—", d.fin || "—", d.registro?.valores.observaciones || d.registro?.valores.observacion || "—"];

function Tabla({ cabecera, filas }: { cabecera: string[]; filas: ReactNode[][] }) {
  return <div className="overflow-x-auto"><table className="nero-tabla"><thead><tr>{cabecera.map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{filas.map((fila,i) => <tr key={i}>{fila.map((c,j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table>{!filas.length && <p>Sin registros para esta consulta.</p>}</div>;
}

export default function IndicadoresContratistas({ seccion, titulo }: { seccion: string; titulo: string }) {
  const { registros } = useModulosDemo();
  const { empresas, usuarios, usuarioActual, puestos, empresaActual } = useDemo();
  const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
  const permisos = puestos.find(p => p.id === usuario?.puestoId && p.empresaId === empresaActual)?.permisos;
  const permiso = (clave: string) => permisos?.[clave] ?? permisos?.[clave.split("/")[0]];
  const leer = (clave: string) => usuario?.rol === "Administrador" || (!!permiso(clave) && permiso(clave) !== "Sin acceso");
  const editar = (clave: string) => usuario?.rol === "Administrador" || (usuario?.rol === "Operador" && ["Edición","Revisión","Aprobación"].includes(permiso(clave) || ""));
  const nombre = empresas.find(e => e.id === empresaActual)?.razonSocial || "";
  const fechaInicial = useFechaActual();
  const [fechaActualizada, actualizarFecha] = useState("");
  const hoy = fechaActualizada || fechaInicial;
  const [busca, buscar] = useState(""), [pagina, paginar] = useState(1);
  const [nivel, nivelar] = useState(""), [tipo, tipar] = useState("");
  const [dias, setDias] = useState(14);
  useEffect(() => {
    try { const valor = plazo(localStorage.getItem(preferencia)); const id = requestAnimationFrame(() => setDias(valor)); return () => cancelAnimationFrame(id); } catch { /* El navegador puede bloquear preferencias locales. */ }
  }, []);
  const [vista, ver] = useState<Nivel>("Trabajador"), [proyecto, elegirProyecto] = useState(""), [estado, elegirEstado] = useState("");
  const [otra, setOtra] = useState(false), [fechaElegida, elegirFecha] = useState("");
  const [modal, abrir] = useState(false), [reporte, elegirReporte] = useState(reportes[0]);
  const [mensaje, avisar] = useState(""), [ocupado, ocupar] = useState(false);
  if (!usuario || !leer("gosst-indicadores/" + seccion)) return <p>Sin permiso para consultar este apartado.</p>;
  const fecha = otra ? fechaElegida : hoy;
  if (!hoy) return <Carga vista="indicadores" etiqueta="Cargando indicadores" />;
  const { proyectos, documentos, recursos, resumen } = analizar(registros, usuarios, empresaActual, nombre, fecha, dias, leer);
  const proyectosVisibles = resumen.filter(f => coincide(busca, ...f.slice(0,3)));
  const paginas = Math.max(1,Math.ceil(proyectosVisibles.length / 10)), actual = Math.min(pagina,paginas);
  const visibles = documentos.filter(d => (!nivel || d.tipo.nivel === nivel) && (!tipo || d.tipo.clave === tipo) && coincide(busca, d.recurso.nombre,d.recurso.codigo,d.registro?.valores.codigo || "",d.registro?.valores.razonSocial || ""));
  const accesos = recursos.filter(r => r.nivel === vista && (!proyecto || r.proyectos.includes(proyecto)) && coincide(busca,r.codigo,r.nombre)).map(r => {
    const relacionados = documentos.filter(d => (d.recurso.nivel === r.nivel && d.recurso.id === r.id) || (r.nivel === "Trabajador" && d.recurso.trabajador === r.id));
    const faltas = [...new Set(relacionados.filter(d => !d.cubierto).map(d => d.tipo.titulo + " · " + d.estado + (d.fin ? " · " + d.vigencia : "")))];
    const estadoAcceso = r.inactivo && fecha === hoy ? "Inactivo" : "No verificado";
    return { recurso: r.nombre + " · " + r.codigo, proyecto: proyectos.filter(p => r.proyectos.includes(p.id)).map(p => p.nombre).join(", ") || "Sin asignación visible", estado: estadoAcceso, faltas };
  }).filter(a => !estado || a.estado === estado);
  const accesoCols = ["Recurso","Proyecto","Estado de acceso","Documentación sin conformidad acreditada"];
  async function exportar(acceso = false) {
    ocupar(true); avisar("");
    try {
      const { generarExcel } = await import("@/modulos/excel-indicadores");
      const proximos = documentos.filter(d => d.categorias.includes(1));
      const cols = acceso ? accesoCols : reporte === reportes[0] ? columnas : ["Nivel", ...docCols];
      const filas = acceso ? accesos.map(a => [a.recurso,a.proyecto,a.estado,a.faltas.join("\n")]) : reporte === reportes[0] ? resumen : proximos.map(d => [d.tipo.nivel,...celdas(d)]);
      const bytes = await generarExcel(acceso ? titulo + " · " + vista : reporte, nombre, fecha, cols, filas);
      descargar(new Blob([bytes], {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}), "aytana-demo-" + seccion + "-" + fecha + ".xlsx");
      abrir(false);
    } catch { avisar("No se pudo generar el archivo Excel."); } finally { ocupar(false); }
  }
  function accion(d: Documento) {
    if (!d.tipo.formulario || (d.tipo.nivel === "Trabajador" && !d.recurso.ficha)) return "Pendiente de " + (d.tipo.formulario ? "ficha laboral" : "implementación");
    if (!editar(d.tipo.clave)) return "Solo consulta";
    const params = new URLSearchParams(d.tipo.nivel === "Proyecto" ? { proyecto: d.recurso.id } : { registrar: d.recurso.id });
    if (d.tipo.nivel === "Empresa" && d.registro) params.set("anterior",d.registro.id);
    return <Link className="nero-boton nero-secundario" href={"/gestion/" + d.tipo.clave + "?" + params}>{d.registro ? "Renovar" : "Registrar"}</Link>;
  }
  return <section className="nero-tarjeta space-y-4"><h1>{titulo}</h1>
    {seccion !== "consolidados" && <div className="nero-acciones"><label className="nero-campo">Buscar<input type="search" value={busca} onChange={e => { buscar(e.target.value); paginar(1); }} /></label><button className="nero-boton nero-secundario" onClick={() => {actualizarFecha(new Date().toISOString().slice(0,10)); paginar(1); avisar("Consulta actualizada a las " + new Date().toLocaleTimeString());}}>Actualizar</button></div>}
    {mensaje && <p role="status">{mensaje}</p>}
    {seccion === "indicadores" && <><p>Cobertura parcial de los tipos documentales de proyecto visibles. El cumplimiento global queda sin calcular hasta definir los requisitos aplicables.</p><Tabla cabecera={columnas} filas={proyectosVisibles.slice((actual-1)*10,actual*10)} /><div className="nero-acciones">{proyectosVisibles.length} de {resumen.length} proyectos · Página {actual} de {paginas}<button disabled={actual===1} onClick={()=>paginar(actual-1)}>Anterior</button><button disabled={actual===paginas} onClick={()=>paginar(actual+1)}>Siguiente</button></div></>}
    {seccion === "consolidados" && <><button className="nero-boton" onClick={()=>abrir(true)}>Seleccionar reporte</button>{modal && <ModalRegistro tituloId="reporte-indicadores" cerrar={()=>abrir(false)}><h2 id="reporte-indicadores">Descargar consolidado</h2><label className="nero-campo">Reporte<select value={reporte} onChange={e=>elegirReporte(e.target.value)}>{reportes.map(r=><option key={r}>{r}</option>)}</select></label><p>Próximos vencimientos dentro de {dias} días.</p><button disabled={ocupado} className="nero-boton" onClick={()=>exportar()}>Descargar</button> <button onClick={()=>abrir(false)}>Cancelar</button></ModalRegistro>}</>}
    {seccion === "documentos-pendientes" && <><div className="grid gap-3 sm:grid-cols-3"><label className="nero-campo">Nivel<select value={nivel} onChange={e=>{nivelar(e.target.value);tipar("");}}><option value="">Todos</option>{niveles.map(n=><option key={n}>{n}</option>)}</select></label><label className="nero-campo">Tipo documental<select value={tipo} onChange={e=>tipar(e.target.value)}><option value="">Todos</option>{tipos.filter(t=>(!nivel || nivel===t.nivel) && leer(t.clave)).map(t=><option key={t.clave} value={t.clave}>{t.titulo} ({t.nivel})</option>)}</select></label><label className="nero-campo">Próximos vencimientos (días)<select value={dias} onChange={e=>{setDias(plazo(e.target.value));try { localStorage.setItem(preferencia,e.target.value); } catch { avisar("Preferencia disponible solo en esta vista."); }}}>{Array.from({length:30},(_,i)=><option key={i}>{i+1}</option>)}</select></label></div><p>«Sin registro» indica ausencia de evidencia para un tipo del catálogo. Su obligatoriedad depende del recurso. Un documento puede figurar en varios grupos según su evaluación y vigencia.</p>{grupos.map((g,i)=>{
      const filas = visibles.filter(d=>d.categorias.includes(i)); return <details key={g}><summary className="cursor-pointer font-semibold">{g} ({filas.length})</summary><Tabla cabecera={[...docCols,"Acciones"]} filas={filas.map(d=>[...celdas(d),accion(d)])} /></details>;
    })}</>}
    {seccion === "verificacion-acceso" && <><div className="nero-acciones">{vistas.map((v,i)=><button key={v} aria-pressed={vista===v} className={"nero-boton " + (vista===v?"":"nero-secundario")} onClick={()=>ver(v)}>{["Trabajadores","Vehículos y maquinarias","Equipos y herramientas"][i]}</button>)}</div>
    <div className="grid gap-3 sm:grid-cols-3"><label className="nero-campo">Estado de habilitación<select value={estado} onChange={e=>elegirEstado(e.target.value)}><option value="">Todos</option><option>No verificado</option><option>Inactivo</option></select></label><label className="nero-campo">Proyecto<select value={proyecto} onChange={e=>elegirProyecto(e.target.value)}><option value="">Todos</option>{proyectos.map(p=><option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label><label className="nero-campo">Consultar fecha<select value={otra?"otra":"hoy"} onChange={e=>{setOtra(e.target.value==="otra");elegirFecha(hoy);}}><option value="hoy">Hoy</option><option value="otra">Otra fecha</option></select></label>{otra && <label className="nero-campo">Fecha<input type="date" value={fechaElegida} onChange={e=>elegirFecha(e.target.value)} /></label>}</div>
    <p>La fecha determina la vigencia documental. Se muestra la asignación actual. La demo carece de un registro de autorizaciones de acceso.</p>
    {fecha ? <><p>{accesos.length} recursos</p><Tabla cabecera={accesoCols} filas={accesos.map(a=>[a.recurso,a.proyecto,a.estado,<details key="detalle"><summary>Ver detalle ({a.faltas.length})</summary>{a.faltas.length ? <ul>{a.faltas.map(f=><li key={f}>{f}</li>)}</ul> : "Sin incidencias documentales conocidas."}</details>])} /><button className="nero-boton" disabled={ocupado} onClick={()=>exportar(true)}>Descargar Excel</button></> : <p>Selecciona una fecha.</p>}</>}
  </section>;
}
