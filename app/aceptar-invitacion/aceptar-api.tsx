"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, ErrorHttp, mensajeApi } from "@/api/cliente";
import { useAccesoApi } from "@/contexto/acceso-api";
import { MarcaAcceso } from "@/componentes/estructura/comprobando-sesion";

export default function AceptarApi() {
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const acceso = useAccesoApi();
  const secreto = useRef("");
  const consulta = useRef<ReturnType<typeof api.consultarInvitacion> | null>(null);
  const [empresa, setEmpresa] = useState("");
  useEffect(() => {
    if (window.location.hash) {
      secreto.current = window.location.hash.slice(1);
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
    let vigente = true;
    async function comprobar() {
      if (!/^[A-Za-z0-9_-]{43}$/.test(secreto.current)) {
        setError("Abre el enlace completo del correo de invitación.");
        return;
      }
      try {
        consulta.current ??= api.consultarInvitacion(secreto.current);
        const datos = await consulta.current;
        if (vigente) setEmpresa(datos.razonSocial);
      } catch (e) {
        if (vigente) setError(mensajeApi(e));
      }
    }
    void comprobar();
    return () => { vigente = false; };
  }, []);

  async function aceptar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (ocupado || !empresa || !secreto.current || !acceso) return;
    const form = event.currentTarget;
    const datos = new FormData(form);
    const clave = String(datos.get("clave"));
    const confirmacion = String(datos.get("confirmacion"));
    if (clave !== confirmacion) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    setOcupado(true);
    setError("");
    try {
      await api.aceptarInvitacion(secreto.current, clave, confirmacion);
      secreto.current = "";
      form.reset();
      acceso.finalizarActivacion();
    } catch (e) {
      if (e instanceof ErrorHttp && e.status === 400) setEmpresa("");
      setError(mensajeApi(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="nero-tarjeta">
      <MarcaAcceso />
      <h1>Activar mi cuenta</h1>
      {!empresa ? (error ? <p role="alert" className="nero-error">{error}</p> :
        <p role="status">Comprobando invitación…</p>) : <>
        <p>Empresa · <strong>{empresa}</strong></p>
        <form onSubmit={aceptar} aria-busy={ocupado} onChange={() => setError("")}>
          <div className="nero-campo">
            <label htmlFor="clave">Nueva contraseña (15 a 256 caracteres)</label>
            <input id="clave" name="clave" type="password" autoComplete="new-password" minLength={15} maxLength={256} required />
          </div>
          <div className="nero-campo">
            <label htmlFor="confirmacion">Confirmar contraseña</label>
            <input id="confirmacion" name="confirmacion" type="password" autoComplete="new-password" minLength={15} maxLength={256} required />
          </div>
          {error && <p className="nero-error" role="alert">{error}</p>}
          <button className="nero-boton" disabled={ocupado}>{ocupado ? "Activando…" : "Aceptar invitación y activar"}</button>
        </form>
      </>}
      <div className="nero-acciones"><Link href="/login" className="nero-enlace">Iniciar sesión</Link></div>
    </section>
  );
}
