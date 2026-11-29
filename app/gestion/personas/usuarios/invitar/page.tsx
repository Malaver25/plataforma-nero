"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useDemo } from "@/contexto/demostracion";
import { roles, descripcionRoles, type Rol } from "@/datos-demo/usuarios";
import { useModulosDemo } from "@/contexto/modulos-demo";
import { claveConfiguracionPuestos } from "@/modulos/configuracion-puestos";

export default function InvitarUsuarioPage() {
  const { empresaActual } = useDemo();
  return <InvitarUsuario key={empresaActual} />;
}
function InvitarUsuario() {
  const { empresas, empresaActual, invitarUsuario, puestos } = useDemo();
  const { registros, configuraciones } = useModulosDemo();
  const campos = registros.filter(r => r.clave === "personas/campos-alta" && !r.archivado);
  const ajustes = configuraciones[empresaActual + ":" + claveConfiguracionPuestos] || {};
  const empresa = empresas.find((item) => item.id === empresaActual)!;
  const [rol, setRol] = useState<Rol>("Operador");
  const [error, setError] = useState("");
  const [invitacion, setInvitacion] = useState<{ id: string; correo: string } | null>(null);

  function invitar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    const nombre = String(datos.get("nombre") ?? "").trim();
    const correo = String(datos.get("correo") ?? "").trim().toLowerCase();
    if (!nombre) { setError("Escribe el nombre del usuario."); return; }
    const camposAdicionales: Record<string, { etiqueta: string; valor: string }> = {};
    for (const campo of campos) {
      const valor = String(datos.get("adicional-" + campo.id) || "").trim();
      if (campo.valores.obligatorio === "si" && !valor) { setError("Completa: " + campo.nombre); return; }
      if (valor && campo.valores.formato === "Correo" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)) { setError("Revisa: " + campo.nombre); return; }
      camposAdicionales[campo.id] = { etiqueta: campo.nombre, valor };
    }
    const resultado = invitarUsuario({ nombre, correo, rol, puestoId: String(datos.get("puesto") || ""), camposAdicionales, avisoInterno: ajustes.alertaAlta === "si" ? ajustes.alertaTexto?.trim() || "Se incorporó un usuario mediante invitación de demostración." : undefined });
    if (resultado.error) { setError(resultado.error); return; }
    if (resultado.id) setInvitacion({ id: resultado.id, correo });
  }

  return (
    <main>
      <Link className="nero-enlace" href="/gestion/personas/usuarios">← Volver a usuarios</Link>
      <div className="nero-titulo"><div><h1>Invitar usuario</h1><p>El nuevo usuario pertenecerá a {empresa.nombreComercial || empresa.razonSocial}.</p></div></div>
      {invitacion ? (
        <section className="nero-tarjeta nero-form-estrecho mx-auto w-full">
          <h2>Invitación de prueba creada</h2>
          <p role="status">{invitacion.correo} figura como pendiente en el equipo. No se ha enviado ningún correo.</p>
          {ajustes.alertaAlta === "si" && <p className="nero-demo">Aviso interno registrado en Configuración → Alerta Nuevo Usuario.</p>}
          <div className="nero-acciones">
            <Link href={`/aceptar-invitacion?usuario=${invitacion.id}`} className="nero-boton">Probar aceptación</Link>
            <Link href="/gestion/personas/usuarios" className="nero-boton nero-secundario">Ver equipo</Link>
            <button className="nero-enlace" onClick={() => { setInvitacion(null); setRol("Operador"); }}>Invitar a otra persona</button>
          </div>
        </section>
      ) : (
        <form className="nero-tarjeta nero-form-estrecho mx-auto w-full" onSubmit={invitar} onChange={() => setError("")}>
          <div className="nero-campo"><label htmlFor="nombre">Nombre completo *</label><input id="nombre" name="nombre" placeholder="Nombre y apellidos" required /></div>
          <div className="nero-campo"><label htmlFor="correo">Correo electrónico *</label><input id="correo" name="correo" type="email" placeholder="usuario@empresa.com" required /></div>
          <div className="nero-campo">
            <label htmlFor="rol">Rol *</label>
            <select id="rol" value={rol} onChange={(e) => setRol(e.target.value as Rol)} aria-describedby="descripcion-rol">{roles.map((item) => <option key={item}>{item}</option>)}</select>
            <small id="descripcion-rol">{descripcionRoles[rol]}</small>
          </div>
          <p className="nero-demo">El usuario establecerá su contraseña al aceptar la invitación. En esta demo no se guardan contraseñas ni se envían correos.</p>
          <div className="nero-campo"><label htmlFor="puesto-invitado">Puesto inicial</label><select id="puesto-invitado" name="puesto"><option value="">Asignar después</option>{puestos.filter(p => p.empresaId === empresaActual).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select><small>Puedes crearlo desde Puestos y permisos y asignarlo ahora o después.</small></div>
          {campos.map(campo => <div className="nero-campo" key={campo.id}><label htmlFor={"adicional-" + campo.id}>{campo.nombre}{campo.valores.obligatorio === "si" ? " *" : ""}</label><input id={"adicional-" + campo.id} name={"adicional-" + campo.id} type={campo.valores.formato === "Correo" ? "email" : campo.valores.formato === "Fecha" ? "date" : "text"} required={campo.valores.obligatorio === "si"} maxLength={5000} /></div>)}
          {error && <p role="alert" className="nero-error">{error}</p>}
          <div className="nero-acciones nero-al-final"><Link href="/gestion/personas/usuarios" className="nero-boton nero-secundario">Cancelar</Link><button type="submit" className="nero-boton">Crear invitación de prueba</button></div>
        </form>
      )}
    </main>
  );
}
