"use client";

import { useState, type FormEvent } from "react";
import { api, ErrorHttp, mensajeApi } from "@/api/cliente";
import type { PreferenciasInterfaz, UsuarioEmpresaApi } from "@/api/contratos";
import { useConsultaApi } from "@/api/consultas";
import { Carga } from "@/componentes/estructura/skeleton";
import { CamposRegistro } from "@/componentes/modulos/campos-registro";
import { useAccesoApi } from "@/contexto/acceso-api";
import { camposInterfaz } from "@/modulos/definiciones";

export default function PersonalizacionPage() {
  const usuario = useAccesoApi()?.usuario;
  if (usuario?.ambito !== "empresarial" || !usuario.permisos.includes("personalizacion.consultar")) return null;
  return <Preferencias key={usuario.membresiaId} usuario={usuario} />;
}

function Preferencias({ usuario }: { usuario: UsuarioEmpresaApi }) {
  const { data, error, reintentar } = useConsultaApi(usuario.membresiaId, api.personalizacion);
  return <>
    <div className="nero-titulo"><div>
      <p className="nero-sobretitulo">{usuario.razonSocial}</p>
      <h1>Personalización de interfaz</h1>
      <p>Estas preferencias se comparten con toda la empresa. Los permisos de acceso se mantienen.</p>
    </div></div>
    {error ? <div role="alert" className="nero-error">{error} <button className="nero-enlace" onClick={reintentar}>Reintentar</button></div>
      : data ? <Formulario usuario={usuario} inicial={data} recargar={reintentar} />
      : <Carga vista="formulario" etiqueta="Cargando preferencias" />}
  </>;
}

function Formulario({ usuario, inicial, recargar }: {
  usuario: UsuarioEmpresaApi; inicial: PreferenciasInterfaz; recargar: () => void;
}) {
  const [guardado, confirmar] = useState(inicial);
  const [datos, cambiar] = useState(inicial);
  const [mensaje, informar] = useState("");
  const [error, fallar] = useState("");
  const [conflicto, bloquear] = useState(false);
  const [ocupado, esperar] = useState(false);
  const edicion = usuario.permisos.includes("personalizacion.editar");
  const pendiente = datos.paneles !== guardado.paneles || datos.indicadores !== guardado.indicadores;
  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (ocupado || !pendiente || !edicion || conflicto) return;
    esperar(true);
    informar("");
    fallar("");
    try {
      const resultado = await api.guardarPersonalizacion(usuario.membresiaId, datos);
      confirmar(resultado);
      cambiar(resultado);
      informar("Preferencias guardadas para toda la empresa.");
    } catch (e) {
      bloquear(e instanceof ErrorHttp && e.status === 409);
      fallar(mensajeApi(e));
    } finally { esperar(false); }
  }
  return <form className="nero-tarjeta" onSubmit={guardar} aria-busy={ocupado}>
    <h2>Preferencias del módulo</h2>
    <fieldset disabled={!edicion || ocupado || conflicto}>
      <legend className="sr-only">Bloques de seguimiento del inicio</legend>
      <CamposRegistro campos={camposInterfaz}
        valores={{ paneles: datos.paneles ? "si" : "no", indicadores: datos.indicadores ? "si" : "no" }}
        cambiar={(campo, valor) => { cambiar({ ...datos, [campo]: valor === "si" }); informar(""); fallar(""); }}
        opcionesCampo={() => []} sinOpciones={() => null} />
    </fieldset>
    {mensaje && <p role="status" className="nero-exito">{mensaje}</p>}
    {error && <p role="alert" className="nero-error">{error}</p>}
    {edicion && <div className="nero-acciones">
      {conflicto ? <button type="button" className="nero-boton" onClick={recargar}>Recargar preferencias</button> : <>
        <button type="submit" className="nero-boton" disabled={!pendiente || ocupado}>{ocupado ? "Guardando…" : "Guardar preferencias"}</button>
        <button type="button" className="nero-boton nero-secundario" disabled={!pendiente || ocupado}
          onClick={() => { cambiar(guardado); fallar(""); informar("Se descartaron los cambios sin guardar."); }}>Descartar cambios</button>
      </>}
    </div>}
  </form>;
}
