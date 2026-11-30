"use client";

import { useState } from "react";
import { useDemo } from "@/contexto/demostracion";
import { useModulosDemo } from "@/contexto/modulos-demo";
import { funcionesPuesto } from "@/datos-demo/organizacion";

export function VerificacionPersonas() {
  const { usuarios, empresaActual, puestos } = useDemo();
  const { revisiones, registrarRevision, configuraciones } = useModulosDemo();
  const [seleccion, setSeleccion] = useState("");
  const [buscar, setBuscar] = useState("");
  const [estado, setEstado] = useState("");
  const [nota, setNota] = useState("");
  const [mensaje, setMensaje] = useState("");
  const equipo = usuarios.filter(u => u.empresaId === empresaActual);
  const usuario = equipo.find(u => u.id === seleccion);
  const puesto = puestos.find(p => p.id === usuario?.puestoId && p.empresaId === empresaActual);
  const ajustes = configuraciones[empresaActual + ":personas/configuracion-puestos"] || {};
  return <section className="nero-tarjeta"><p className="nero-demo">Revisión local de usuarios e invitados. Consultar o registrar una revisión no altera sus permisos, estado ni invitación.</p>
    <button className="nero-boton" disabled={!equipo.length} onClick={() => { setSeleccion(equipo[0]?.id || ""); setNota(""); setMensaje(""); }}>Revisión de usuario</button>
    <div className="nero-filtros"><div><label htmlFor="revision-buscar">Buscar usuario</label><input id="revision-buscar" value={buscar} onChange={e => setBuscar(e.target.value)} /></div><div><label htmlFor="revision-estado">Estado</label><select id="revision-estado" value={estado} onChange={e => setEstado(e.target.value)}><option value="">Todos</option><option>Activo</option><option>Pendiente</option></select></div></div>
    <div className="nero-tabla"><table><thead><tr><th>Usuario</th><th>Correo</th><th>Estado</th><th>Puesto</th><th>Revisiones locales</th><th>Acción</th></tr></thead><tbody>{equipo.filter(u => (!estado || u.estado === estado) && (u.nombre + " " + u.correo).toLocaleLowerCase().includes(buscar.toLocaleLowerCase())).map(u => <tr key={u.id}><td>{u.nombre}</td><td>{u.correo}</td><td><span className="nero-estado" data-estado={u.estado}>{u.estado}</span></td><td>{puestos.find(p => p.id === u.puestoId && p.empresaId === empresaActual)?.nombre || "Sin puesto"}</td><td>{revisiones.filter(r => r.usuarioId === u.id).length}</td><td><button className="nero-enlace" onClick={() => { setSeleccion(u.id); setNota(""); setMensaje(""); }}>Revisar {u.nombre}</button></td></tr>)}</tbody></table></div>
    {usuario && <section className="mt-5 rounded-lg border border-slate-300 p-4" aria-label="Revisión de usuario"><h2>Revisión de {usuario.nombre}</h2><p>{usuario.correo} · {usuario.estado} · Rol declarado: {usuario.rol}</p><p>Puesto: {puesto?.nombre || "Sin puesto asignado"}</p>
      <div className="nero-tabla"><table><thead><tr><th>Función</th><th>Permiso del puesto</th></tr></thead><tbody>{funcionesPuesto.map(f => <tr key={f.id}><td>{f.nombre}</td><td>{puesto?.permisos[f.id] || "Sin puesto asignado"}</td></tr>)}</tbody></table></div>
      <h3 className="mt-4 font-semibold">Datos adicionales del alta</h3><dl>{Object.entries(usuario.camposAdicionales || {}).map(([id, c]) => <div key={id}><dt>{c.etiqueta}</dt><dd>{c.valor || "Sin completar"}</dd></div>)}</dl>{!Object.keys(usuario.camposAdicionales || {}).length && <p>No se registraron campos adicionales.</p>}
      {ajustes.contactoNombre && <p>Contacto de Personas: {ajustes.contactoNombre} · {ajustes.contactoCorreo} · {ajustes.contactoTelefono}</p>}
      <form onSubmit={e => { e.preventDefault(); const error = registrarRevision(usuario.id, nota); setMensaje(error || "Revisión registrada en la demostración."); if (!error) setNota(""); }}><div className="nero-campo"><label htmlFor="revision-nota">Observaciones *</label><textarea id="revision-nota" required maxLength={5000} value={nota} onChange={e => setNota(e.target.value)} /></div><button className="nero-boton">Registrar revisión</button><button type="button" className="nero-enlace ml-4" onClick={() => setSeleccion("")}>Cerrar revisión</button></form><p role="status">{mensaje}</p>
      <ul className="nero-historial">{revisiones.filter(r => r.usuarioId === usuario.id).map(r => <li key={r.id}><span>{r.nota}</span><small>{r.fecha} · {equipo.find(u => u.id === r.revisorId)?.nombre || "Usuario no disponible"}</small></li>)}</ul>
    </section>}
  </section>;
}

export function LogPersonas() {
  const { usuarios, empresaActual } = useDemo();
  const { revisiones } = useModulosDemo();
  const [buscar, setBuscar] = useState("");
  const [tipo, setTipo] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [pagina, setPagina] = useState(1);
  const equipo = usuarios.filter(u => u.empresaId === empresaActual);
  const eventos = [...equipo.filter(u => u.altaDemo).map(u => ({ id: "alta-" + u.id, fecha: u.altaDemo!, usuario: u.nombre, tipo: "Invitación creada", detalle: "Invitación local; no se envió correo ni se inició sesión." })), ...revisiones.map(r => ({ id: r.id, fecha: r.fecha, usuario: equipo.find(u => u.id === r.usuarioId)?.nombre || "Usuario no disponible", tipo: "Revisión de usuario", detalle: r.nota }))].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const filtrados = eventos.filter(e => (!tipo || e.tipo === tipo) && (!desde || e.fecha.slice(0, 10) >= desde) && (!hasta || e.fecha.slice(0, 10) <= hasta) && (e.usuario + " " + e.detalle).toLocaleLowerCase().includes(buscar.toLocaleLowerCase()));
  const total = Math.max(1, Math.ceil(filtrados.length / 10)), pag = Math.min(pagina, total);
  return <section className="nero-tarjeta"><h2>Eventos locales de demostración</h2><p className="nero-demo">Este listado recoge únicamente invitaciones creadas y revisiones realizadas en esta sesión. No contiene accesos reales, IP, sesiones autenticadas ni auditoría del servidor. El historial general sigue en Configuración.</p>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><div className="nero-campo"><label htmlFor="log-buscar">Usuario o detalle</label><input id="log-buscar" value={buscar} onChange={e => { setBuscar(e.target.value); setPagina(1); }} /></div><div className="nero-campo"><label htmlFor="log-tipo">Evento local</label><select id="log-tipo" value={tipo} onChange={e => { setTipo(e.target.value); setPagina(1); }}><option value="">Todos</option><option>Invitación creada</option><option>Revisión de usuario</option></select></div><div className="nero-campo"><label htmlFor="log-desde">Desde</label><input id="log-desde" type="date" value={desde} onChange={e => { setDesde(e.target.value); setPagina(1); }} /></div><div className="nero-campo"><label htmlFor="log-hasta">Hasta</label><input id="log-hasta" type="date" value={hasta} onChange={e => { setHasta(e.target.value); setPagina(1); }} /></div></div>
    {desde && hasta && desde > hasta && <p role="alert">La fecha inicial es posterior a la final.</p>}
    <div className="nero-tabla"><table><thead><tr><th>Fecha / hora (UTC)</th><th>Usuario</th><th>Evento local</th><th>Detalle</th></tr></thead><tbody>{filtrados.slice((pag - 1) * 10, pag * 10).map(e => <tr key={e.id}><td>{e.fecha}</td><td>{e.usuario}</td><td>{e.tipo}</td><td>{e.detalle}</td></tr>)}</tbody></table></div>
    {!filtrados.length && <p className="nero-vacio">No hay eventos locales que coincidan con los filtros.</p>}
    <div className="nero-paginacion"><span>{filtrados.length} eventos · Página {pag} de {total}</span><div><button disabled={pag <= 1} onClick={() => setPagina(pag - 1)}>Anterior</button><button disabled={pag >= total} onClick={() => setPagina(pag + 1)}>Siguiente</button></div></div>
  </section>;
}
