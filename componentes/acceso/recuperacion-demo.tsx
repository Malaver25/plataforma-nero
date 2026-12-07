"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

/** Recorrido visual: no consulta cuentas, cambia credenciales ni escribe en almacenamiento. */
export function RecuperacionDemo({ nuevaClave = false }: { nuevaClave?: boolean }) {
  const [completado, setCompletado] = useState(false);
  const [error, setError] = useState("");

  function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formulario = event.currentTarget;
    const datos = new FormData(formulario);
    if (nuevaClave) {
      const clave = String(datos.get("clave") || "");
      if (clave.trim().length < 8) {
        setError("Utiliza al menos 8 caracteres, sin contar espacios al inicio y al final.");
        return;
      }
      if (clave !== datos.get("confirmacion")) {
        setError("Las contraseñas no coinciden.");
        return;
      }
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(datos.get("correo") || "").trim())) {
      setError("Introduce un correo electrónico válido, por ejemplo demo@example.com.");
      return;
    }
    formulario.reset();
    setError("");
    setCompletado(true);
  }

  return <main className="nero-acceso">
    <section className="nero-tarjeta">
      <div className="nero-marca"><span aria-hidden="true">A</span> AYTANA</div>
      <h1>{nuevaClave ? "Nueva contraseña de prueba" : "Recuperar contraseña"}</h1>
      <p>{nuevaClave ? "Prueba la validación de una nueva contraseña y su confirmación." : "Introduce un correo ficticio para recorrer la recuperación de acceso."}</p>
      <p className="nero-demo">Simulación de demostración. Usa solo datos ficticios. No se envían correos, no se guardan contraseñas ni tokens y no se modifican credenciales.</p>
      {completado ? <div className="mt-6 space-y-4">
        <p role="status" className="nero-demo">{nuevaClave
          ? "Simulación completada: los campos son válidos. Tu contraseña no se ha cambiado ni guardado."
          : "Solicitud simulada: no se ha enviado ningún enlace ni se ha comprobado si existe una cuenta con ese correo."}</p>
        {!nuevaClave && <Link className="nero-boton" href="/restablecer-contrasena-demo">Probar nueva contraseña (demo)</Link>}
      </div> : <form onSubmit={enviar} onChange={() => setError("")}>
        {nuevaClave ? <>
          <div className="nero-campo">
            <label htmlFor="clave-demo">Nueva contraseña ficticia</label>
            <input id="clave-demo" name="clave" type="password" autoComplete="off" minLength={8} maxLength={128} required aria-describedby="ayuda-clave" />
            <small id="ayuda-clave">De 8 a 128 caracteres. No utilices una contraseña real.</small>
          </div>
          <div className="nero-campo">
            <label htmlFor="confirmacion-demo">Confirmar contraseña ficticia</label>
            <input id="confirmacion-demo" name="confirmacion" type="password" autoComplete="off" minLength={8} maxLength={128} required />
          </div>
        </> : <div className="nero-campo">
          <label htmlFor="correo-demo">Correo electrónico</label>
          <input id="correo-demo" name="correo" type="email" autoComplete="off" placeholder="demo@example.com" maxLength={254} required />
        </div>}
        {error && <p role="alert" className="nero-error">{error}</p>}
        <button className="nero-boton" type="submit">{nuevaClave ? "Validar nueva contraseña (simulación)" : "Enviar enlace de recuperación"}</button>
      </form>}
      <p className="nero-pie"><Link className="nero-enlace" href="/login">Volver al inicio de sesión</Link></p>
    </section>
  </main>;
}
