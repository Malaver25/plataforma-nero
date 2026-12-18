"use client";

import { useState, type FormEvent } from "react";
import { api, ErrorHttp, mensajeApi } from "@/api/cliente";
import type { ConfiguracionEmpresaApi, UsuarioEmpresaApi } from "@/api/contratos";
import { useConsultaApi } from "@/api/consultas";
import { Carga } from "@/componentes/estructura/skeleton";
import { CamposEmpresa } from "@/componentes/organizacion/campos-empresa";
import { useAccesoApi } from "@/contexto/acceso-api";

export default function ConfiguracionPage() {
  const usuario = useAccesoApi()?.usuario;
  if (usuario?.ambito !== "empresarial" || !usuario.permisos.includes("organizacion.consultar") || !usuario.permisos.includes("organizacion.configurar")) return null;
  return <Configuracion key={usuario.membresiaId} usuario={usuario} />;
}

function Configuracion({ usuario }: { usuario: UsuarioEmpresaApi }) {
  const { data, error, reintentar } = useConsultaApi(usuario.membresiaId, api.configuracionEmpresa);
  return <>
    <div className="nero-titulo"><div>
      <p className="nero-sobretitulo">{usuario.razonSocial}</p>
      <h1>Configuración empresarial</h1>
      <p>Edita el nombre comercial, el contacto y la actividad. Los datos de la ficha se comparten con Organizaciones.</p>
    </div></div>
    {error ? <div role="alert" className="nero-error">{error} <button className="nero-enlace" onClick={reintentar}>Reintentar</button></div>
      : data ? <Formulario usuario={usuario} inicial={data.organizacion} recargar={reintentar} />
      : <Carga vista="formulario" etiqueta="Cargando configuración" />}
  </>;
}

function borrador(empresa: ConfiguracionEmpresaApi) {
  return {
    nombreComercial: empresa.nombreComercial ?? "", correoContacto: empresa.correoContacto ?? "",
    telefono: empresa.telefono ?? "", actividad: empresa.actividad ?? "",
  };
}

function Formulario({ usuario, inicial, recargar }: {
  usuario: UsuarioEmpresaApi; inicial: ConfiguracionEmpresaApi; recargar: () => void;
}) {
  const [empresa, confirmar] = useState(inicial);
  const [datos, cambiar] = useState(() => borrador(inicial));
  const [mensaje, informar] = useState("");
  const [error, fallar] = useState("");
  const [ocupado, esperar] = useState(false);
  const [conflicto, bloquear] = useState(false);
  const anterior = borrador(empresa);
  const pendiente = Object.entries(datos).some(([clave, valor]) => anterior[clave as keyof typeof datos] !== valor);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (ocupado || conflicto || !pendiente) return;
    if (datos.telefono.trim() && !/^\+?[0-9() .-]*[0-9][0-9() .-]*$/.test(datos.telefono.trim())) {
      fallar("Revisa el formato del teléfono.");
      return;
    }
    esperar(true);
    informar("");
    fallar("");
    try {
      const resultado = await api.configurarEmpresa({
        membresiaId: usuario.membresiaId, version: empresa.version,
        nombreComercial: datos.nombreComercial.trim() || null, correoContacto: datos.correoContacto.trim() || null,
        telefono: datos.telefono.trim() || null, actividad: datos.actividad.trim() || null,
      });
      confirmar(resultado.organizacion);
      cambiar(borrador(resultado.organizacion));
      informar("Configuración empresarial guardada.");
    } catch (e) {
      bloquear(e instanceof ErrorHttp && e.status === 409);
      fallar(mensajeApi(e));
    } finally { esperar(false); }
  }

  return <form className="nero-formulario" aria-busy={ocupado} onSubmit={guardar}
    onChangeCapture={() => { informar(""); fallar(""); }}>
    <fieldset className="contents" disabled={ocupado || conflicto}>
      <CamposEmpresa razonSocial={empresa.razonSocial} ruc={empresa.ruc}
        nombreComercial={datos.nombreComercial} setNombreComercial={nombreComercial => cambiar({ ...datos, nombreComercial })}
        perfil={{
          ...datos, tipoPersona: empresa.tipoPersona ?? "", formaJuridica: empresa.formaJuridica ?? "",
          direccion: empresa.direccion ?? "", region: empresa.region ?? "", ciudad: empresa.ciudad ?? "",
          codigoPostal: empresa.codigoPostal ?? "", moneda: empresa.monedaBase, zonaHoraria: empresa.zonaHoraria, logo: "",
        }}
        cambiar={(campo, valor) => {
          if (campo === "actividad" || campo === "correoContacto" || campo === "telefono") cambiar({ ...datos, [campo]: valor });
        }} />
    </fieldset>
    {mensaje && <p role="status" className="nero-exito">{mensaje}</p>}
    {error && <p role="alert" className="nero-error">{error}</p>}
    <div className="nero-acciones nero-al-final">
      {conflicto ? <button type="button" className="nero-boton" onClick={recargar}>Recargar ficha</button> : <>
        <button type="button" className="nero-boton nero-secundario" disabled={!pendiente || ocupado}
          onClick={() => { cambiar(anterior); fallar(""); informar("Se descartaron los cambios sin guardar."); }}>Descartar cambios</button>
        <button type="submit" className="nero-boton" disabled={!pendiente || ocupado}>{ocupado ? "Guardando…" : "Guardar cambios"}</button>
      </>}
    </div>
  </form>;
}
