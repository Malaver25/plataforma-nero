"use client";

import { procesoDisponible, validadorEtapa } from "@/modulos/formulario-digital";
import { puedeGestionar } from "@/modulos/gestion-verificada";
import { BarraFiltros, Paginacion, paginaVisible } from "./presentacion-compartida";
import Link from "next/link";
import { useDemo } from "@/contexto/demostracion";
import { useModulosDemo } from "@/contexto/modulos-demo";
import { funcionesPuesto } from "@/datos-demo/organizacion";
import { medicionesPendientes } from "@/modulos/flujos";
import { useState } from "react";
import { useFechaActual } from "./fecha-actual";
import { destinatariosDocumento } from "@/modulos/documentacion-personas";
import { coincideDocumento, etiquetaCatalogo, fechaAltaDocumento } from "@/modulos/personas-pendientes";

function Tabla({ columnas, filas, vacio }: { columnas: string[]; filas: string[][]; vacio: string }) {
  return <div className="nero-tabla">
    <table>
      <thead><tr>{columnas.map((titulo) => <th scope="col" key={titulo}>{titulo}</th>)}</tr></thead>
      <tbody>{filas.map((fila, indice) => <tr key={indice}>{fila.map((valor, posicion) => <td key={posicion}>{columnas[posicion] === "Estado" ? <span className="nero-estado" data-estado={valor}>{valor || "—"}</span> : valor || "—"}</td>)}</tr>)}</tbody>
    </table>
    {!filas.length && <p className="nero-vacio" role="status">{vacio}</p>}
  </div>;
}
function datosTamano(bytes: number) { return bytes < 1024 ? bytes + " B" : (bytes / 1024 / 1024).toFixed(2) + " MB"; }

export default function VistaConsulta({ clave }: { clave: string }) {
  const { empresaActual, usuarios, usuarioActual, puestos } = useDemo();
  const { registros } = useModulosDemo();
  const hoy = useFechaActual();
  const [pagina, setPagina] = useState(1);
  const [estadoProceso, setEstadoProceso] = useState("");
  const [corte, setCorte] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [tipo, setTipo] = useState("");
  const [fechaDesde, setFechaDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [clasificacion, setClasificacion] = useState("");
  const [filtrosAplicados, setFiltrosAplicados] = useState({ busqueda: "", tipo: "", fechaDesde: "", fechaHasta: "", clasificacion: "" });
  const [errorFiltros, setErrorFiltros] = useState("");
  const [busquedaRealizada, setBusquedaRealizada] = useState(false);
  const usuario = usuarios.find((item) => item.id === usuarioActual && item.empresaId === empresaActual);
  const puesto = puestos.find((item) => item.id === usuario?.puestoId && item.empresaId === empresaActual);
  const puestosEmpresa = puestos.filter((item) => item.empresaId === empresaActual);
  const documentosPropios = registros.filter(r => r.clave === "personas/documentacion" && !r.archivado && destinatariosDocumento(r.valores).includes(usuarioActual));
  const opcionesDocumento = (campo: string) => [...new Set(documentosPropios.map(r => etiquetaCatalogo(r, campo, registros)).filter(Boolean))].sort();
  let columnas = ["Nombre", "Estado"];
  let filas: string[][] = [];
  let descripcion = "Consulta de demostración: no se conecta con servicios externos.";
  let vacio = "No hay elementos que mostrar en esta sesión.";
  let destino = "";
  let textoEnlace = "Abrir registros relacionados";

  if (clave === "personas/mis-documentos") {
    columnas = ["Documento", "Tipo", "Clasificación Documento", "Fecha de alta", "Acción", "Estado"];
    const documentos = registros.filter((item) => item.clave === "personas/documentacion" && item.empresaId === empresaActual && !item.archivado && destinatariosDocumento(item.valores).includes(usuarioActual));
    const coincidencias = documentos.filter(item => coincideDocumento(item, filtrosAplicados, registros));
    filas = coincidencias
      .map((item) => [item.nombre, etiquetaCatalogo(item, "tipo", registros), etiquetaCatalogo(item, "clasificacionDocumento", registros), fechaAltaDocumento(item) || "Sin fecha de alta registrada", item.valores.accion || "", item.estado]);
    descripcion = "Documentos de personal asignados al usuario seleccionado en la demostración.";
    destino = "/gestion/personas/documentacion";
    vacio = busquedaRealizada ? "No hay documentos que coincidan con la búsqueda." : "No hay documentos asignados a este usuario.";
  } else if (clave === "personas/verificacion-accesos") {
    columnas = ["Nombre", "Correo", "Estado"];
    filas = usuarios.filter((item) => item.empresaId === empresaActual && item.estado === "Pendiente")
      .map((item) => [item.nombre, item.correo, item.estado]);
    descripcion = "Usuarios pendientes de invitación. No verifica identidad, accesos ni aprobación administrativa.";
    destino = "/gestion/personas/usuarios";
  } else if (clave === "personas/mapa-permisos") {
    columnas = ["Puesto", "Función", "Nivel propuesto"];
    filas = puestosEmpresa.flatMap((item) => funcionesPuesto.map((funcion) => [item.nombre, funcion.nombre, item.permisos[funcion.id]]));
    descripcion = "Mapa de permisos declarados para los puestos. No restringe acceso a rutas ni datos.";
    destino = "/gestion/personas/puestos";
  } else if (clave === "objetivos/pendientes" || clave === "indicadores/pendientes") {
    const objetivos = clave.startsWith("objetivos");
    const origen = objetivos ? "objetivos/planificacion" : "indicadores/registro";
    const mediciones = objetivos ? "objetivos/mediciones" : "indicadores/mediciones";
    columnas = ["Elemento", "Estado", "Fechas pendientes de medición"];
    filas = registros.filter((item) => item.clave === origen && !item.archivado && (objetivos ? ["Planificado", "En seguimiento"].includes(item.estado) : item.estado === "Activo"))
      .map(item => ({ item, fechas: medicionesPendientes(item, registros.filter(m => m.clave === mediciones), corte || hoy) }))
      .filter(({ fechas }) => fechas.length > 0)
      .map(({ item, fechas }) => [item.nombre, item.estado, fechas.join(", ")]);
    descripcion = "Periodos sin cubrir hasta la fecha de corte. Abre el calendario para registrar cada medición.";
    destino = "/gestion/" + (objetivos ? "objetivos" : "indicadores") + "/seguimiento";
    vacio = "No hay periodos pendientes con las fechas y frecuencias registradas.";
  } else if (clave === "infinity/disponibles") {
    columnas = ["Proceso digital", "Estado"];
    filas = registros.filter((item) => procesoDisponible(item, hoy) && puedeGestionar("infinity/solicitudes", usuario, puestos))
      .map((item) => [item.nombre, item.estado]);
    descripcion = "Procesos listos en la maqueta, todavía no publicables ni ejecutables por externos.";
    destino = "/gestion/infinity/ejecutar";
  } else if (clave === "infinity/validaciones") {
    columnas = ["Solicitud", "Estado", "Proceso"];
    filas = registros.filter((item) => item.clave === "infinity/solicitudes" && !item.archivado && validadorEtapa(item, registros) === usuarioActual && puedeGestionar("infinity/solicitudes", usuario, puestos))
      .map((item) => [item.nombre, item.estado, registros.find((r) => r.id === item.valores.procesoDigital)?.nombre || "No encontrado"]);
    descripcion = "Solicitudes pendientes de validación asignadas al usuario activo en cualquiera de las tres etapas. No se envían notificaciones ni se aprueban automáticamente.";
    destino = "/gestion/infinity/solicitudes";
  } else if (clave === "ayuda/permisos") {
    columnas = ["Función", "Nivel asignado al puesto"];
    filas = funcionesPuesto.map((funcion) => [funcion.nombre, puesto?.permisos[funcion.id] || "Sin puesto asignado"]);
    descripcion = "Usuario de prueba: " + (usuario?.nombre || "No seleccionado") + ". Estos niveles son informativos, no autorización de servidor.";
    destino = "/gestion/personas/puestos";
    textoEnlace = "Ver puestos y permisos";
  } else if (clave === "ayuda/espacio") {
    columnas = ["Archivo adjunto", "Apartado", "Tamaño temporal"];
    filas = registros.flatMap((item) => item.archivos.map((archivo) => [archivo.name, item.clave, datosTamano(archivo.size)]));
    const total = registros.reduce((acumulado, item) => acumulado + item.archivos.reduce((suma, archivo) => suma + archivo.size, 0), 0);
    descripcion = "Archivos actualmente en memoria: " + datosTamano(total) + ". Se conservan localmente al completar el guardado; esta cifra no mide la cuota de IndexedDB ni espacio usado en un servidor.";
  }

  return <section className="nero-tarjeta">
    {clave.endsWith("/pendientes") && <div className="nero-campo"><label htmlFor="pendientes-corte">Fecha de corte</label><input id="pendientes-corte" type="date" value={corte || hoy} onChange={e => setCorte(e.target.value)} /></div>}
    {clave === "personas/mis-documentos" && <form className="nero-seccion" onSubmit={(event) => {
      event.preventDefault();
      if (fechaDesde && fechaHasta && fechaDesde > fechaHasta) { setErrorFiltros("La fecha inicial no puede ser posterior a la fecha final."); return; }
      setErrorFiltros("");
      setFiltrosAplicados({ busqueda, tipo, fechaDesde, fechaHasta, clasificacion });
      setBusquedaRealizada(true);
    }}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <div className="nero-campo"><label htmlFor="mis-documentos-busqueda">Búsqueda Libre</label><input id="mis-documentos-busqueda" type="search" value={busqueda} onChange={event => setBusqueda(event.target.value)} /></div>
        <div className="nero-campo"><label htmlFor="mis-documentos-tipo">Tipo</label><select id="mis-documentos-tipo" value={tipo} onChange={event => setTipo(event.target.value)}><option value="">Todos</option>{opcionesDocumento("tipo").map(o => <option key={o}>{o}</option>)}</select></div>
        <div className="nero-campo"><label htmlFor="mis-documentos-desde">A partir de</label><input id="mis-documentos-desde" type="date" value={fechaDesde} onChange={event => setFechaDesde(event.target.value)} /></div>
        <div className="nero-campo"><label htmlFor="mis-documentos-hasta">Hasta</label><input id="mis-documentos-hasta" type="date" value={fechaHasta} onChange={event => setFechaHasta(event.target.value)} /></div>
        <div className="nero-campo"><label htmlFor="mis-documentos-clasificacion">Clasificación Documento</label><select id="mis-documentos-clasificacion" value={clasificacion} onChange={event => setClasificacion(event.target.value)}><option value="">Todas</option>{opcionesDocumento("clasificacionDocumento").map(o => <option key={o}>{o}</option>)}</select></div>
      </div>
      {errorFiltros && <p role="alert" className="nero-error">{errorFiltros}</p>}
      <div className="nero-acciones"><button className="nero-boton" type="submit">Buscar</button></div>
      <p className="nero-texto-secundario">El rango usa la fecha de alta registrada en la demo. Los documentos antiguos sin fecha conocida se muestran al dejar el rango vacío. Los catálogos se administran desde Documentación Personas.</p>
    </form>}
    <p className="nero-demo">{descripcion}</p>
    {clave.startsWith("infinity/") ? (() => {
      const filtradas = filas.filter(f => f.join(" ").toLocaleLowerCase().includes(busqueda.toLocaleLowerCase()) && (!estadoProceso || f[1] === estadoProceso));
      const paginaActual = paginaVisible(pagina, filtradas.length, 10);
      return <><BarraFiltros><div><label htmlFor="consulta-procesos">Buscar</label><input id="consulta-procesos" value={busqueda} onChange={e => { setBusqueda(e.target.value); setPagina(1); }} /></div><div><label htmlFor="consulta-estado">Estado</label><select id="consulta-estado" value={estadoProceso} onChange={e => { setEstadoProceso(e.target.value); setPagina(1); }}><option value="">Todos</option>{[...new Set(filas.map(f => f[1]))].map(e => <option key={e}>{e}</option>)}</select></div></BarraFiltros><Tabla columnas={columnas} filas={filtradas.slice((paginaActual - 1) * 10, paginaActual * 10)} vacio={vacio} /><Paginacion total={filtradas.length} pagina={paginaActual} cambiar={setPagina} singular="registro" plural="registros" /></>;
    })() : <Tabla columnas={columnas} filas={filas} vacio={vacio} />}
    {destino && <div className="nero-acciones"><Link href={destino} className="nero-boton nero-secundario">{textoEnlace}</Link></div>}
  </section>;
}
