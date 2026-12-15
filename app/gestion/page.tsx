"use client";

import Link from "next/link";
import { useDemo } from "@/contexto/demostracion";
import InicioEmpresa from "@/componentes/estructura/inicio-empresa";
import { rutaSeccion } from "@/modulos/catalogo";
import { PanelSeguimiento } from "@/componentes/modulos/seguimiento";

export default function InicioGestionPage() {
  const { empresas, empresaActual, usuarios, usuarioActual, sedes, procesos, puestos } = useDemo();
  const empresa = empresas.find((item) => item.id === empresaActual)!;
  const usuario = usuarios.find((item) => item.id === usuarioActual)!;
  const equipo = usuarios.filter((item) => item.empresaId === empresaActual);
  const resumen = [
    { titulo: "Sedes", cantidad: sedes.filter((item) => item.empresaId === empresaActual).length, url: "/gestion/organizacion/sedes" },
    { titulo: "Procesos", cantidad: procesos.filter((item) => item.empresaId === empresaActual).length, url: "/gestion/organizacion/procesos" },
    { titulo: "Puestos", cantidad: puestos.filter((item) => item.empresaId === empresaActual).length, url: "/gestion/personas/puestos" },
    { titulo: "Personas", cantidad: equipo.length, url: "/gestion/personas/usuarios" },
  ];
  return (
    <InicioEmpresa mostrarGuiaDemo empresa={empresa.nombreComercial || empresa.razonSocial} nombre={usuario.nombre}
      descripcion="Empieza por la estructura y las personas de tu organización."
      accion={<Link className="nero-boton" href="/gestion/organizacion">Ver estructura</Link>}
      resumen={resumen} destino={modulo => rutaSeccion(modulo.id, modulo.secciones[0].id)}>
      <PanelSeguimiento />
      <div className="nero-columnas">
        <section className="nero-tarjeta">
          <h2>Construye tu organización</h2>
          <div className="nero-accesos">
            <Link href="/gestion/organizacion/sedes"><strong>Sedes y centros de trabajo</strong><span>Define dónde se realizan las actividades.</span></Link>
            <Link href="/gestion/organizacion/procesos"><strong>Procesos de la organización</strong><span>Relaciona las actividades con su sede.</span></Link>
            <Link href="/gestion/personas/puestos"><strong>Puestos y responsabilidades</strong><span>Define funciones, procesos y niveles de acceso propuestos.</span></Link>
            <Link href="/gestion/personas/usuarios"><strong>Personas del equipo</strong><span>Asigna un puesto a cada usuario e invita a tu equipo.</span></Link>
          </div>
        </section>
        <div className="nero-pila">
          <section className="nero-tarjeta"><h2>Pendientes de configuración</h2><ul className="nero-lista-resumen">
            <li><Link href="/gestion/personas/usuarios" className="nero-enlace">Personas sin puesto</Link><strong>{equipo.filter((item) => !item.puestoId).length}</strong></li>
            <li><Link href="/gestion/personas/usuarios" className="nero-enlace">Invitaciones pendientes</Link><strong>{equipo.filter((item) => item.estado === "Pendiente").length}</strong></li>
          </ul></section>
          <section className="nero-tarjeta"><span className="nero-etiqueta">Explora el frontend</span><h2>Gestión documental</h2><p className="nero-texto-secundario">Prueba la biblioteca, registra documentos y revisa sus datos y adjuntos durante esta sesión.</p><Link className="nero-enlace" href="/gestion/documentos/controlados">Abrir biblioteca</Link></section>
        </div>
      </div>
    </InicioEmpresa>
  );
}
