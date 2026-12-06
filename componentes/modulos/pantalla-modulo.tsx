"use client";
import IndicadoresContratistas from "./indicadores-contratistas";
import ProyectosContratistas from "./proyectos-contratistas";
import TrabajadoresContratistas from "./trabajadores-contratistas";
import ClinicaContratista from "./clinica-contratista";
import ComunicacionContratistas from "./comunicacion-contratistas";
import ConductoresContratistas from "./conductores-contratistas";
import VehiculosContratistas from "./vehiculos-contratistas";
import { idsDocumentosTrabajador } from "@/modulos/trabajadores-contratistas";
import { ArchivosDemo } from "./archivos-demo";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { modulos, configuracionesEspecializadas, rutaSeccion, type Campo, type Modulo, type Seccion } from "@/modulos/catalogo";
import { useDemo } from "@/contexto/demostracion";
import { useModulosDemo, type Registro, type Valores } from "@/contexto/modulos-demo";
import CamposFormulario, { leerValores } from "./campos-formulario";
import VistaConsulta from "./vista-consulta";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import VistaEspecial from "./vista-especial";
import { AccionesFlujo } from "./documentos";
import { Disenador, EditarRespuestas } from "./formularios-dinamicos";
import { stock, registroProtegido, transiciones } from "@/modulos/flujos";
import { Resultados } from "./seguimiento";
import DetalleOperativo from "./detalle-operativo";
import DestinatariosDocumento from "./destinatarios-documento";
import { AccionesModulo } from "./acciones-registro";
import ConfiguracionPuestos from "./configuracion-puestos";
import { SelectorCatalogo } from "./gestor-personas";
import { EncabezadoApartado, IndicadoresApartado, BarraFiltros, TablaResponsiva, Paginacion, EstadoVacio, ResumenAdjuntos } from "./presentacion-compartida";
import { useFormatoFechas } from "./formato-fechas";
import { resumenDenuncias, moduloVerificado, puedeGestionar } from "@/modulos/gestion-verificada";
import { etiquetaCatalogo } from "@/modulos/personas-pendientes";

export function descargar(archivo: Blob, nombre: string) {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function fechaVisible(valor: string) {
  return new Intl.DateTimeFormat("es-PE", { dateStyle: "short", timeStyle: "short", timeZone: "America/Lima" }).format(new Date(valor));
}

export default function PantallaModulo({ moduloId, seccionId }: { moduloId: string; seccionId: string }) {
  const { empresaActual } = useDemo();
  const query = useSearchParams().toString();
  const modulo = modulos.find((item) => item.id === moduloId)!;
  const seccion = modulo.secciones.find((item) => item.id === seccionId)!;
  if (moduloId === "gosst-indicadores" && seccionId !== "configuracion") return <IndicadoresContratistas key={empresaActual + seccionId} seccion={seccionId} titulo={seccion.titulo} />;
  if (moduloId === "gosst-comunicacion" && seccionId === "inicio") return <ComunicacionContratistas key={empresaActual} />;
  if (moduloId === "gosst-equipos" && seccionId !== "configuracion") return <VehiculosContratistas equipos key={empresaActual + seccionId} seccion={seccionId} />;
  if (moduloId === "gosst-vehiculos" && seccionId !== "configuracion") return <VehiculosContratistas key={empresaActual + seccionId} seccion={seccionId} />;
  if (moduloId === "gosst-conductores" && seccionId !== "configuracion") return <ConductoresContratistas key={empresaActual + seccionId} seccion={seccionId} />;
  if (moduloId === "gosst-documentos" && seccionId === "clinica") return <ClinicaContratista key={empresaActual} />;
  if (moduloId === "gosst-proyectos" && seccionId !== "configuracion") return <ProyectosContratistas key={empresaActual + seccionId} seccion={seccionId} />;
  if (moduloId === "gosst-trabajadores" && (seccionId === "registro" || idsDocumentosTrabajador.includes(seccionId))) return <TrabajadoresContratistas key={empresaActual + seccionId} seccion={seccionId} />;
  return <ContenidoModulo key={empresaActual + moduloId + seccionId + query} modulo={modulo} seccion={seccion} />;
}

function FiltrosClasicos({ children }: { children: ReactNode }) { return <div className="nero-filtros">{children}</div>; }
function TablaClasica({ children }: { children: ReactNode; anchoMinimo: number }) { return <div className="nero-tabla"><table>{children}</table></div>; }
function ContenidoModulo({ modulo, seccion }: { modulo: Modulo; seccion: Seccion }) {
  const { registros, archivar, opcionesCampo } = useModulosDemo();
  const clave = modulo.id + "/" + seccion.id;
  const estandar = moduloVerificado(clave);
  const Filtros = estandar ? BarraFiltros : FiltrosClasicos;
  const Tabla = estandar ? TablaResponsiva : TablaClasica;
  const { usuarios, puestos, usuarioActual, empresaActual } = useDemo();
  const editarPermitido = !estandar || puedeGestionar(clave, usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual), puestos);
  const formatoFecha = useFormatoFechas();
  const parametros = useSearchParams();
  const propios = registros.filter((item) => item.clave === clave);
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState("");
  const [archivados, setArchivados] = useState(false);
  const [orden, setOrden] = useState("recientes");
  const [relacion, setRelacion] = useState<Record<string, string>>({});
  const [pagina, setPagina] = useState(1);
  const [vista, setVista] = useState<"lista" | "formulario" | "detalle">(parametros.has("editar") ? "formulario" : parametros.has("registro") ? "detalle" : parametros.has("crear") ? "formulario" : "lista");
  const [seleccionado, setSeleccionado] = useState<string | null>(parametros.get("editar") || parametros.get("registro"));
  const [mensaje, setMensaje] = useState("");
  const titulo = useRef<HTMLHeadingElement>(null);
  const registro = propios.find((item) => item.id === seleccionado);
  const columnas = (seccion.campos || []).filter((campo) => campo.tipo !== "area" && campo.tipo !== "casilla").slice(0, 4);
  const esListado = !seccion.modo || seccion.modo === "registros";
  const filtrados = propios.filter((item) => item.archivado === archivados && (!estado || item.estado === estado) && Object.entries(relacion).every(([k, v]) => !v || (item.valores[k] || "").split("|").includes(v)) && (item.nombre + " " + Object.values(item.valores).join(" ") + " " + (seccion.campos || []).filter(c => c.referencia).map(c => mostrar(c, item)).join(" ")).toLocaleLowerCase().includes(busqueda.trim().toLocaleLowerCase())).sort((a, b) => orden === "nombre" ? a.nombre.localeCompare(b.nombre, "es") : orden === "estado" ? a.estado.localeCompare(b.estado, "es") : propios.indexOf(b) - propios.indexOf(a));
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / 8));
  const paginaActual = Math.min(pagina, totalPaginas);

  function mostrar(campo: Campo, item: Registro) {
    if (["personas/planes-documentales", "personas/documentacion"].includes(clave) && ["tipo", "clasificacionDocumento"].includes(campo.id)) return etiquetaCatalogo(item, campo.id, registros) || "Sin completar";
    const valor = item.valores[campo.id];
    if (campo.tipo === "casilla") return valor === "si" ? "Sí" : "No";
    if (campo.referencia) return (campo.multiple ? (valor || "").split("|") : [valor]).map(v => opcionesCampo(campo, item.valores).find(opcion => opcion.id === v)?.nombre).filter(Boolean).join(", ") || "Sin asignar";
    if (estandar && campo.tipo === "fecha") return formatoFecha(valor);
    return valor || "Sin completar";
  }
  function volver() { setVista("lista"); setSeleccionado(null); titulo.current?.focus(); }
  function exportar() {
    const campos = seccion.campos || [];
    const celda = (valor: string) => '"' + (/^\s*[=+\-@]/.test(valor) ? "'" + valor : valor).replaceAll('"', '""') + '"';
    const filas = [["Nombre", "Estado", ...campos.map((campo) => campo.etiqueta)], ...filtrados.map((item) => [item.nombre, item.estado, ...campos.map((campo) => mostrar(campo, item))])];
    descargar(new Blob(["\uFEFF" + filas.map((fila) => fila.map(celda).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }), "aytana-" + modulo.id + "-" + seccion.id + ".csv");
    setMensaje("Se exportaron " + filtrados.length + " registros de la vista filtrada.");
  }

  return <main>
    {seccion.modo === "configuracion" && seccion.id !== "configuracion" && !(modulo.id === "organizacion" && seccion.id === "personalizacion") && <Link className="nero-enlace" href={rutaSeccion(modulo.id, "configuracion")}>Volver a Configuración</Link>}
    {estandar ? <EncabezadoApartado titulo={seccion.titulo} descripcion={seccion.descripcion || modulo.descripcion} acciones={esListado && vista === "lista" && editarPermitido ? <button className="nero-boton" onClick={() => { setSeleccionado(null); setVista("formulario"); setMensaje(""); }}>Crear {seccion.singular}</button> : undefined} /> : <>
    <div className="nero-titulo"><div><p className="nero-sobretitulo">{modulo.titulo}</p><h1 ref={titulo} tabIndex={-1}>{seccion.titulo}</h1><p>{seccion.descripcion || modulo.descripcion}</p></div>
      {esListado && vista === "lista" && editarPermitido && <button className="nero-boton" onClick={() => { setSeleccionado(null); setVista("formulario"); setMensaje(""); }}>Crear {seccion.singular}</button>}
    </div>
    </>}
    {mensaje && <p className="nero-exito" role="status">{mensaje}</p>}
    {seccion.modo === "especial" && <VistaEspecial modulo={modulo.id} seccion={seccion.id} formularioCampus={modulo.id === "personas" && seccion.id === "campus" ? ({ seccionId, registro, iniciales, cancelar, guardado }) => <FormularioRegistro key={seccionId + (registro?.id || "nuevo")} clave={"personas/" + seccionId} seccion={modulo.secciones.find(s => s.id === seccionId)!} registro={registro} iniciales={iniciales} cancelar={cancelar} guardado={guardado} /> : undefined} />}
    {modulo.id !== "personas" && esListado && vista === "lista" && <div className="nero-acciones nero-seccion">{modulo.secciones.filter(s => s.modo === "especial").map(s => <Link key={s.id} className="nero-boton nero-secundario" href={`/gestion/${modulo.id}/${s.id}`}>{s.titulo}</Link>)}</div>}
    {seccion.modo === "consulta" && <VistaConsulta clave={clave} />}
    {seccion.modo === "informacion" && <div className="nero-pila">{seccion.contenido?.map((bloque) => <section className="nero-tarjeta" key={bloque.titulo}><h2>{bloque.titulo}</h2><p className="nero-texto-secundario">{bloque.texto}</p></section>)}</div>}
    {seccion.modo === "configuracion" && (clave === "personas/configuracion-puestos" ? <ConfiguracionPuestos /> : <Configuracion clave={clave} seccion={seccion} />)}
    {seccion.id === "configuracion" && <ApartadosConfiguracion moduloId={modulo.id} />}
    {seccion.modo === "estadisticas" && (modulo.id === "denuncias" ? <EstadisticasDenuncias /> : <Estadisticas modulo={modulo} />)}
    {modulo.id === "indicadores" && seccion.modo === "estadisticas" && <Resultados modulo="indicadores" />}
    {seccion.modo === "lectura" && <section className="nero-tarjeta"><h2>Actividad registrada en la demostración</h2><ul className="nero-historial">{registros.filter((item) => item.clave.startsWith(modulo.id + "/")).flatMap((item) => item.historial.map((evento, indice) => <li key={item.id + indice}><strong>{item.nombre}</strong><span>{evento.accion}</span><small>{estandar ? formatoFecha(evento.fecha) : fechaVisible(evento.fecha)}</small></li>))}</ul>{!registros.some((item) => item.clave.startsWith(modulo.id + "/") && item.historial.length) && <p className="nero-vacio">Todavía no hay cambios registrados en este módulo.</p>}</section>}
    {esListado && vista === "formulario" && <FormularioRegistro clave={clave} seccion={seccion} registro={registro} cancelar={volver} guardado={(id) => { setSeleccionado(id); setVista("detalle"); setMensaje("Registro guardado en la demostración."); }} />}
    {esListado && vista === "detalle" && !registro && <section className="nero-tarjeta"><p>El registro ya no está disponible en esta sesión.</p><button className="nero-boton" onClick={volver}>Volver al listado</button></section>}
    {esListado && vista === "detalle" && registro && <section className="nero-tarjeta">
      <div className="nero-seccion-cabecera"><div><span className="nero-etiqueta">{registro.archivado ? "Archivado" : registro.estado}</span><h2>{registro.nombre}</h2></div><button className="nero-boton nero-secundario" onClick={volver}>Volver al listado</button></div>
      <dl className="nero-detalle-grid">{(seccion.campos || []).map((campo) => <div key={campo.id} className={campo.tipo === "area" ? "nero-ancho-completo" : ""}><dt>{campo.etiqueta}</dt><dd>{mostrar(campo, registro)}</dd></div>)}</dl>
      {clave === "personas/formacion" && (registro.valores.lugar || registro.valores.eficacia) && <details><summary>Datos históricos de la formación</summary><p>Lugar o aula virtual: {registro.valores.lugar || "Sin dato"}</p><p>Evaluación de eficacia: {registro.valores.eficacia || "Sin dato"}</p></details>}
    {clave === "riesgos/registro" && <ResultadoRiesgo valores={registro.valores} />}
      <AccionesFlujo key={registro.id} registro={registro} />
      <DetalleOperativo key={"operativo-" + registro.id} registro={registro} />
      {clave === "infinity/inventario" && <p className="nero-demo">Existencias actuales: <strong>{stock(registro, registros)}</strong> {registro.valores.unidad}. {stock(registro, registros) < Number(registro.valores.minimo || 0) ? "Stock por debajo del mínimo." : "Stock dentro del mínimo definido."}</p>}
      <h3 className="nero-subtitulo">Archivos de esta sesión</h3>
      {registro.archivos.length ? <ul className="nero-archivos">{registro.archivos.map((archivo, indice) => <li key={indice}><span>{archivo.name}</span>{clave === "documentos/controlados" && registro.valores.descarga === "no" ? <small>Descarga desactivada en la interfaz</small> : <button className="nero-enlace" onClick={() => descargar(archivo, archivo.name)}>Descargar</button>}</li>)}</ul> : <p className="nero-texto-secundario">No se adjuntaron archivos.</p>}
      <h3 className="nero-subtitulo">Historial de cambios</h3>
      <ul className="nero-historial">{registro.historial.map((evento, indice) => <li key={indice}><span>{evento.accion}</span><small>{estandar ? formatoFecha(evento.fecha) : fechaVisible(evento.fecha)}</small></li>)}</ul>
      {!registro.historial.length && <p className="nero-texto-secundario">Registro de ejemplo sin cambios.</p>}
      <div className="nero-acciones"><button className="nero-boton" disabled={!editarPermitido || registroProtegido(registro)} onClick={() => setVista("formulario")}>Editar registro</button>{editarPermitido && clave !== "infinity/movimientos" && <button className="nero-boton nero-secundario" onClick={() => { archivar(registro.id); setMensaje(registro.archivado ? "Registro restaurado." : "Registro archivado. Puedes restaurarlo desde Archivados."); }}>{registro.archivado ? "Restaurar" : "Archivar"}</button>}</div>
    </section>}
    {esListado && vista === "lista" && <>
      {estandar ? <IndicadoresApartado indicadores={[{ etiqueta: "Activos", valor: propios.filter(r => !r.archivado).length }, ...(seccion.campos?.some(c => c.id === "responsable") ? [{ etiqueta: "Con responsable", valor: propios.filter(r => !r.archivado && r.valores.responsable).length }] : []), { etiqueta: "Archivados", valor: propios.filter(r => r.archivado).length }]} /> : <>
      <dl className="nero-resumen">
        <div className="nero-tarjeta"><dt>Registros activos</dt><dd>{propios.filter((item) => !item.archivado).length}</dd></div>
        <div className="nero-tarjeta"><dt>Con responsable</dt><dd>{propios.filter((item) => !item.archivado && item.valores.responsable).length}</dd></div>
        <div className="nero-tarjeta"><dt>Archivados</dt><dd>{propios.filter((item) => item.archivado).length}</dd></div>
      </dl>
      </>}
      <section className="nero-tarjeta">
        <details className="nero-seccion"><summary>Filtros por relaciones</summary><div className="nero-form-grid">{(seccion.campos || []).filter(c => c.referencia).map(c => <div className="nero-campo" key={c.id}><label htmlFor={"filtrar-" + c.id}>{c.etiqueta}</label><select id={"filtrar-" + c.id} value={relacion[c.id] || ""} onChange={e => { setRelacion({ ...relacion, [c.id]: e.target.value }); setPagina(1); }}><option value="">Todos</option>{opcionesCampo(c).map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></div>)}</div><button className="nero-enlace" onClick={() => setRelacion({})}>Limpiar filtros por relaciones</button></details>
        <div className="nero-seccion-cabecera"><div className="nero-conmutador"><button aria-pressed={!archivados} onClick={() => { setArchivados(false); setPagina(1); }}>Activos</button><button aria-pressed={archivados} onClick={() => { setArchivados(true); setPagina(1); }}>Archivados</button></div><button className="nero-boton nero-secundario" disabled={!filtrados.length} onClick={exportar}>Exportar CSV</button></div>
        <Filtros>
          <div><label htmlFor="buscar-modulo">Buscar registro</label><input id="buscar-modulo" type="search" value={busqueda} placeholder="Nombre o contenido" onChange={(event) => { setBusqueda(event.target.value); setPagina(1); }} /></div>
          <div><label htmlFor="estado-modulo">Estado</label><select id="estado-modulo" value={estado} onChange={(event) => { setEstado(event.target.value); setPagina(1); }}><option value="">Todos los estados</option>{seccion.estados?.map((item) => <option key={item}>{item}</option>)}</select></div>
          <div><label htmlFor="orden-modulo">Ordenar</label><select id="orden-modulo" value={orden} onChange={(event) => setOrden(event.target.value)}><option value="recientes">Últimos creados</option><option value="nombre">Nombre</option><option value="estado">Estado</option></select></div>
        </Filtros>
        <Tabla anchoMinimo={850}><caption className="sr-only">{seccion.titulo} de la empresa actual</caption><thead><tr><th scope="col">Nombre</th><th scope="col">Estado</th>{columnas.map((campo) => <th key={campo.id} scope="col">{campo.etiqueta}</th>)}<th scope="col">Acciones</th></tr></thead><tbody>
          {filtrados.slice((paginaActual - 1) * 8, paginaActual * 8).map((item) => <tr key={item.id}><td><button className="nero-enlace font-semibold" onClick={() => { setSeleccionado(item.id); setVista("detalle"); setMensaje(""); }}>{item.nombre}</button><small>{estandar ? <ResumenAdjuntos archivos={item.archivos} /> : item.archivos.length + " archivos"}</small></td><td><span className="nero-estado" data-estado={item.estado}>{item.estado}</span></td>{columnas.map((campo) => <td key={campo.id}>{mostrar(campo, item)}</td>)}<td><AccionesModulo registro={item} editar={() => { setSeleccionado(item.id); setVista("formulario"); setMensaje(""); }} /></td></tr>)}
        </tbody></Tabla>
        {estandar ? <>{!filtrados.length && <EstadoVacio texto="No hay registros para estos filtros." accion={<button className="nero-enlace" onClick={() => { setBusqueda(""); setEstado(""); setRelacion({}); }}>Limpiar filtros</button>} />}<Paginacion total={filtrados.length} pagina={paginaActual} cambiar={setPagina} porPagina={8} singular="registro" plural="registros" /></> : <>
        {!filtrados.length && <div className="nero-vacio"><h2>{busqueda || estado ? "No hay coincidencias" : archivados ? "No hay registros archivados" : "Comienza con el primer registro"}</h2><p>{busqueda || estado ? "Prueba con otros filtros." : "Los registros de prueba aparecerán aquí."}</p>{(busqueda || estado) && <button className="nero-enlace" onClick={() => { setBusqueda(""); setEstado(""); }}>Limpiar filtros</button>}</div>}
        <div className="nero-paginacion"><span>{filtrados.length} registros · Página {paginaActual} de {totalPaginas}</span><div><button className="nero-boton nero-secundario" disabled={paginaActual <= 1} onClick={() => setPagina(paginaActual - 1)}>Anterior</button><button className="nero-boton nero-secundario" disabled={paginaActual >= totalPaginas} onClick={() => setPagina(paginaActual + 1)}>Siguiente</button></div></div>
        </>}
      </section>
    </>}
  </main>;
}

export function FormularioRegistro({ clave, seccion, registro, iniciales, cancelar, guardado }: { clave: string; seccion: Seccion; registro?: Registro; iniciales?: Valores; cancelar: () => void; guardado: (id: string) => void }) {
  const { guardar, configuraciones, registros } = useModulosDemo();
  const { empresaActual } = useDemo();
  const parametros = useSearchParams();
  const esPlanDocumental = clave === "personas/planes-documentales";
  const esDocumentoPersonal = clave === "personas/documentacion";
  const valoresIniciales = registro?.valores || { ...(configuraciones[empresaActual + ":" + clave.split("/")[0] + "/configuracion"] || {}), ...Object.fromEntries((seccion.campos || []).filter(c => parametros.has(c.id)).map(c => [c.id, parametros.get(c.id)!])), ...iniciales };
  const [nombre, setNombre] = useState(registro?.nombre || "");
  const [estado, setEstado] = useState(registro?.estado || seccion.estados?.[0] || "");
  const [valores, setValores] = useState<Valores>({ ...(clave === "personas/formacion" ? { tipoAccion: "Nueva acción formativa" } : {}), ...valoresIniciales });
  const [archivos, setArchivos] = useState<File[]>(registro?.archivos || []);
  const [error, setError] = useState("");
  function cambiar(id: string, valor: string) {
    setValores((actual) => ({ ...actual, [id]: valor, ...(id === "sede" ? { proceso: "", ...(clave === "organizacion/departamentos" ? { padre: "" } : {}) } : {}), ...(id === "proyecto" ? { hito: "" } : {}) }));
    setError("");
  }
  function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const capturados = { ...valores, ...leerValores(event.currentTarget, seccion.campos || []) };
    setValores(capturados);
    const resultado = guardar(clave, { id: registro?.id, nombre, estado, valores: capturados, archivos });
    if (resultado.error) setError(resultado.error);
    else if (resultado.id) guardado(resultado.id);
  }
  return <form className="nero-tarjeta" onSubmit={enviar}>
    <h2>{registro ? "Editar " : "Crear "}{seccion.singular}</h2>
    <p className="nero-texto-secundario">* Campos obligatorios. {transiciones[clave] ? "Las etapas se completan desde las acciones del detalle." : "Los estados se registran manualmente en esta demostración."}</p>
    <div className="nero-form-grid">
      <div className="nero-campo"><label htmlFor="nombre-modulo">{esPlanDocumental ? "Denominación de plan de gestión" : "Nombre o título"} *</label><input id="nombre-modulo" value={nombre} onChange={(event) => setNombre(event.target.value)} required maxLength={160} autoFocus /></div>
      <div className="nero-campo"><label htmlFor="estado-registro">Estado *</label><select id="estado-registro" disabled={!!transiciones[clave]} value={estado} onChange={(event) => setEstado(event.target.value)} required>{seccion.estados?.map((item) => <option key={item}>{item}</option>)}</select></div>
    </div>
    {esDocumentoPersonal && <DestinatariosDocumento valor={valores.persona || ""} cambiar={valor => cambiar("persona", valor)} />}
    {(esPlanDocumental || esDocumentoPersonal) && <SelectorCatalogo catalogo={esPlanDocumental ? "tipos-planes" : "tipos-personal"} valores={valores} cambiar={cambiar} requerido={esPlanDocumental} />}
    {esDocumentoPersonal && <SelectorCatalogo catalogo="clasificaciones-personal" valores={valores} cambiar={cambiar} />}
    {clave === "personas/formacion" && <fieldset className="nero-opciones"><legend>Tipo de acción formativa *</legend>{seccion.campos!.find(c => c.id === "tipoAccion")!.opciones!.map(opcion => <label key={opcion}><input type="radio" name="tipoAccion" value={opcion} checked={valores.tipoAccion === opcion} onChange={() => cambiar("tipoAccion", opcion)} required />{opcion}</label>)}</fieldset>}
    <CamposFormulario campos={(seccion.campos || []).filter(campo => !(esDocumentoPersonal && ["persona", "tipo", "clasificacionDocumento"].includes(campo.id)) && !(esPlanDocumental && campo.id === "tipo") && !(clave === "personas/formacion" && campo.id === "tipoAccion"))} valores={valores} cambiar={cambiar} />
    {["comunicaciones/cuestionarios", "infinity/procesos"].includes(clave) && <Disenador valores={valores} cambiar={cambiar} />}
    {clave === "infinity/solicitudes" && valores.respuestas && <EditarRespuestas proceso={registros.find(r => r.id === valores.procesoDigital)} contenido={valores.respuestas} cambiar={v => cambiar("respuestas", v)} permitido={estado === "Borrador" && registros.find(r => r.id === valores.procesoDigital)?.valores.edicion === "si"} />}
    {clave === "infinity/inventario" && <p>Precio de referencia expresado en {configuraciones[empresaActual + ":infinity/configuracion"]?.moneda || "PEN"}.</p>}
    {clave === "riesgos/registro" && <ResultadoRiesgo valores={valores} />}
    {clave === "organizacion/activos" && <div className="nero-campo"><label htmlFor="agrupacion-activo">Agrupación de la sede seleccionada</label><select id="agrupacion-activo" disabled><option>No hay catálogo de agrupaciones de sedes</option></select><small>Esta relación queda pendiente de definición; no se asignan agrupaciones ficticias.</small></div>}
    {!esPlanDocumental && clave !== "organizacion/activos" && <ArchivosDemo archivos={archivos} cambiar={setArchivos} error={setError} etiqueta="Adjuntos de prueba" />}
    {error && <p role="alert" className="nero-error">{error}</p>}
    <div className="nero-acciones"><button className="nero-boton" type="submit">Guardar registro</button><button className="nero-boton nero-secundario" type="button" onClick={cancelar}>Cancelar</button></div>
  </form>;
}
function ResultadoRiesgo({ valores }: { valores: Valores }) {
  const p = Number(valores.probabilidad), i = Number(valores.impacto);
  return p >= 1 && p <= 5 && i >= 1 && i <= 5 ? <p className="nero-demo">Valor inicial orientativo: <strong>{p * i} / 25</strong> · Probabilidad × impacto. No incluye eficacia de controles ni riesgo residual.</p> : null;
}

export function ApartadosConfiguracion({ moduloId }: { moduloId: string }) {
  const { empresaActual } = useDemo();
  if (moduloId === "personas") return <ConfiguracionPuestos key={empresaActual} />;
  const modulo = modulos.find(m => m.id === moduloId)!;
  return <div className="nero-pila nero-seccion">
    {configuracionesEspecializadas(modulo).map(seccion => <Configuracion key={empresaActual + ":" + moduloId + "/" + seccion.id} clave={moduloId + "/" + seccion.id} seccion={seccion} integrado />)}
  </div>;
}

function Configuracion({ clave, seccion, integrado = false }: { clave: string; seccion: Seccion; integrado?: boolean }) {
  const { empresaActual } = useDemo();
  const { configuraciones, configurar } = useModulosDemo();
  const guardados = configuraciones[empresaActual + ":" + clave] || {};
  const [valores, setValores] = useState<Valores>({ ...guardados });
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  return <form className="nero-tarjeta" onSubmit={(event) => { event.preventDefault(); const capturados = leerValores(event.currentTarget, seccion.campos || []); setValores(capturados); const problema = configurar(clave, capturados); setError(problema || ""); setMensaje(problema ? "" : "Preferencias guardadas en la demostración. No activan servicios externos."); }}>
    <h2>{integrado ? seccion.titulo : "Preferencias del módulo"}</h2>
    {integrado && <p className="nero-texto-secundario">{seccion.descripcion}</p>}
    <CamposFormulario campos={seccion.campos || []} valores={valores} cambiar={(id, valor) => { setValores((actual) => ({ ...actual, [id]: valor })); setMensaje(""); setError(""); }} />
    {error && <p className="nero-error" role="alert">{error}</p>}{mensaje && <p className="nero-exito" role="status">{mensaje}</p>}
    <div className="nero-acciones"><button className="nero-boton" type="submit">Guardar preferencias</button><button className="nero-boton nero-secundario" type="button" onClick={() => { setValores({ ...guardados }); setError(""); setMensaje("Se descartaron los cambios sin guardar."); }}>Descartar cambios</button></div>
  </form>;
}
function Estadisticas({ modulo }: { modulo: Modulo }) {
  const { registros } = useModulosDemo();
  const datos = registros.filter((item) => item.clave.startsWith(modulo.id + "/") && !item.archivado);
  const estados = Array.from(new Set(datos.map((item) => item.estado)));
  return <div className="nero-columnas"><section className="nero-tarjeta"><h2>Distribución por estado</h2>{estados.map((estado) => {
    const cantidad = datos.filter((item) => item.estado === estado).length;
    return <div className="nero-barra-fila" key={estado}><div><span>{estado}</span><strong>{cantidad}</strong></div><meter min={0} max={Math.max(datos.length, 1)} value={cantidad} aria-label={estado + ": " + cantidad + " registros"} /></div>;
  })}{!datos.length && <p className="nero-vacio">Crea registros para ver la distribución.</p>}</section><section className="nero-tarjeta"><h2>Registros por apartado</h2><ul className="nero-lista-resumen">{modulo.secciones.filter((seccion) => !seccion.modo).map((seccion) => <li key={seccion.id}><span>{seccion.titulo}</span><strong>{datos.filter((item) => item.clave === modulo.id + "/" + seccion.id).length}</strong></li>)}</ul><p className="nero-texto-secundario">Los conteos se calculan a partir de los registros activos de esta demostración.</p></section></div>;
}

function EstadisticasDenuncias() {
  const { registros } = useModulosDemo();
  const [filtro, setFiltro] = useState<Valores>({});
  const { datos, estados } = resumenDenuncias(registros, filtro);
  return <section className="nero-tarjeta"><BarraFiltros><div><label htmlFor="estadistica-buscar">Buscar</label><input id="estadistica-buscar" value={filtro.busqueda || ""} onChange={e => setFiltro({ ...filtro, busqueda: e.target.value })} /></div><div><label htmlFor="estadistica-apartado">Apartado</label><select id="estadistica-apartado" value={filtro.clave || ""} onChange={e => setFiltro({ ...filtro, clave: e.target.value, estado: "" })}><option value="">Todos</option><option value="denuncias/registro">Comunicaciones recibidas</option><option value="denuncias/investigaciones">Investigaciones</option></select></div><div><label htmlFor="estadistica-estado">Estado</label><select id="estadistica-estado" value={filtro.estado || ""} onChange={e => setFiltro({ ...filtro, estado: e.target.value })}><option value="">Todos</option>{resumenDenuncias(registros, { clave: filtro.clave }).estados.map(r => <option key={r.estado}>{r.estado}</option>)}</select></div></BarraFiltros><IndicadoresApartado indicadores={[{ etiqueta: "Registros filtrados", valor: datos.length }, ...estados.map(r => ({ etiqueta: r.estado, valor: r.cantidad }))]} />{!datos.length && <EstadoVacio texto="No hay registros para estos filtros." />}<p>Recuentos calculados desde comunicaciones e investigaciones activas de la empresa. No constituyen indicadores de un canal público real.</p></section>;
}
