"use client";

import Link from "next/link";
import { useState } from "react";
import { AccionesRegistro, DetalleDatos } from "@/componentes/modulos/acciones-registro";
import FormularioEmpresa from "./configuracion/formulario-empresa";
import { useDemo } from "@/contexto/demostracion";
import ArbolProcesos, { ArbolDepartamentos } from "@/componentes/organizacion/arbol-procesos";
import RecorridoOrganizacion from "@/componentes/organizacion/recorrido-organizacion";
import { useModulosDemo } from "@/contexto/modulos-demo";

export default function OrganizacionPage() {
  const { empresaActual, usuarioActual } = useDemo();
  return <GestionOrganizacion key={empresaActual + usuarioActual} />;
}

function GestionOrganizacion() {
  const [busqueda, setBusqueda] = useState("");
  const [editando, setEditando] = useState(false);
  const { empresas, empresaActual, sedes, procesos, puestos, usuarios, usuarioActual } = useDemo();
  const { registros } = useModulosDemo();
  const empresa = empresas.find((item) => item.id === empresaActual)!;
  const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual && u.estado === "Activo");
  if (!usuario || !empresa) return <main><h1>Organizaciones</h1><p role="alert">No hay una organización autorizada para este usuario.</p></main>;
  const puedeEditar = usuario.rol === "Administrador";
  const denominacion = empresa.nombreComercial || empresa.razonSocial;
  const visible = [empresa.razonSocial, empresa.nombreComercial].some(nombre => nombre.toLocaleLowerCase().includes(busqueda.trim().toLocaleLowerCase()));
  const procesosEmpresa = procesos.filter(p => p.empresaId === empresaActual);
  const departamentosEmpresa = registros.filter(r => r.empresaId === empresaActual && r.clave === "organizacion/departamentos" && !r.archivado);
  const activosEmpresa = registros.filter(r => r.empresaId === empresaActual && r.clave === "organizacion/activos" && !r.archivado);
  const sedesEmpresa = sedes.filter((sede) => sede.empresaId === empresaActual);
  return <main>
    <div className="nero-titulo"><div><p className="nero-sobretitulo">Organización</p><h1>Estructura de {empresa.nombreComercial || empresa.razonSocial}</h1><p>Consulta cómo se relacionan las sedes, los procesos y los puestos.</p></div></div>
    <section className="nero-tarjeta mb-6" aria-label="Listado de organizaciones">
      <div className="nero-seccion-cabecera"><h2>Organizaciones</h2><button type="button" className="nero-boton" disabled title="Requiere administración global, no disponible en el contexto empresarial" aria-describedby="limite-organizaciones">Nueva organización</button></div>
      <p id="limite-organizaciones" className="nero-demo">Empresa y organización representan el mismo registro. Esta cuenta solo puede consultar su empresa activa. Crear organizaciones corresponde al flujo existente de administración de plataforma; la demo todavía no distingue un permiso global. La eliminación no está disponible: la organización activa y sus dependencias deben conservarse.</p>
      <div className="nero-campo"><label htmlFor="buscar-organizacion">Buscar por nombre</label><input id="buscar-organizacion" type="search" value={busqueda} onChange={e => setBusqueda(e.target.value)} /></div>
      <div className="nero-tabla"><table><thead><tr><th>Denominación de la organización</th><th>Sedes</th><th>Procesos</th><th>Departamentos</th><th>Activos</th><th>Acciones</th></tr></thead><tbody>{visible && <tr><td>{denominacion}<small>{empresa.razonSocial}</small></td><td>{sedesEmpresa.length}</td><td>{procesosEmpresa.length}</td><td><Link className="nero-enlace" href="/gestion/organizacion/departamentos">Ver departamentos ({departamentosEmpresa.length})</Link></td><td><Link className="nero-enlace" href="/gestion/organizacion/activos">Ver activos ({activosEmpresa.length})</Link></td><td><AccionesRegistro nombre={denominacion} detalle={<DetalleDatos datos={{ "Razón social": empresa.razonSocial, "Nombre comercial": empresa.nombreComercial, RUC: empresa.ruc, Administrador: empresa.administrador, Correo: empresa.correo, Estado: empresa.estado, Perfil: { ...empresa.perfil, logo: empresa.perfil.logo ? "Logotipo configurado" : "Sin logotipo" }, Sedes: sedesEmpresa.length, Procesos: procesosEmpresa.length, Departamentos: departamentosEmpresa.length, Activos: activosEmpresa.length }} />} editar={puedeEditar ? () => setEditando(true) : undefined} /></td></tr>}</tbody></table></div>
      {!visible && <p className="nero-vacio">No hay organizaciones autorizadas que coincidan con la búsqueda.</p>}
    </section>
    {editando && puedeEditar && <section aria-label="Editar organización" className="mb-6"><h2>Editar organización</h2><button type="button" className="nero-enlace mb-4" onClick={() => setEditando(false)}>Cerrar / cancelar edición</button><FormularioEmpresa key={empresa.id} empresa={empresa} /></section>}
    <section aria-label="Resumen de la organización"><h2 className="mb-4">Resumen de {denominacion}</h2>
    <RecorridoOrganizacion />
    <div className="nero-pila">{sedesEmpresa.map((sede) => {
      const procesosSede = procesos.filter((item) => item.empresaId === empresaActual && item.sedeId === sede.id);
      const puestosSede = puestos.filter((item) => item.empresaId === empresaActual && item.sedeId === sede.id);
      const departamentos = registros.filter(r => r.clave === "organizacion/departamentos" && !r.archivado && r.valores.sede === sede.id);
      return <section key={sede.id} className="nero-tarjeta">
        <div className="nero-seccion-cabecera"><div><h2>{sede.nombre}</h2><p className="nero-texto-secundario">{sede.direccion || "Sin dirección registrada"}</p></div><span className="nero-etiqueta">Sede</span></div>
        <div className="nero-columnas">
          <div><h3>Procesos ({procesosSede.length})</h3><ArbolProcesos procesos={procesosSede} />{!procesosSede.length && <p className="nero-texto-secundario">Aún no hay procesos en esta sede.</p>}</div>
          <div><h3>Puestos ({puestosSede.length})</h3><ul className="nero-lista-resumen">{puestosSede.map((puesto) => <li key={puesto.id}><div><strong>{puesto.nombre}</strong><small>{puesto.procesoIds.map((id) => procesosSede.find((item) => item.id === id)?.nombre).filter(Boolean).join(", ") || "Sin procesos asignados"}</small></div><span className="nero-texto-secundario">{usuarios.filter((item) => item.empresaId === empresaActual && item.puestoId === puesto.id).length} personas</span></li>)}</ul>{!puestosSede.length && <p className="nero-texto-secundario">Aún no hay puestos en esta sede.</p>}</div>
        </div>
        <div className="nero-seccion"><h3>Departamentos ({departamentos.length})</h3><ArbolDepartamentos departamentos={departamentos} />{!departamentos.length && <p className="nero-texto-secundario">Esta sede todavía no tiene departamentos registrados.</p>}</div>
      </section>;
    })}{!sedesEmpresa.length && <div className="nero-tarjeta nero-vacio"><p>Esta organización todavía no tiene sedes.</p><p>Registra la primera sede desde la pestaña Sedes.</p></div>}</div>
    </section>
  </main>;
}
