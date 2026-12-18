"use client";

import { useState, type FormEvent } from "react";
import { api, ErrorHttp, mensajeApi } from "@/api/cliente";
import { useConsultaApi } from "@/api/consultas";
import type { OrganizacionApi, UsuarioEmpresaApi } from "@/api/contratos";
import Link from "next/link";
import { Carga } from "@/componentes/estructura/skeleton";
import { ModalRegistro } from "@/componentes/modulos/acciones-registro";
import { CampoOrganizacion, ListadoOrganizaciones } from "@/componentes/organizacion/ficha-organizacion";
import { useAccesoApi } from "@/contexto/acceso-api";

export default function OrganizacionPage() {
  const usuario = useAccesoApi()?.usuario;
  if (usuario?.ambito !== "empresarial" || !usuario.permisos.includes("organizacion.consultar")) return null;
  return <>
      <div className="nero-titulo"><div><p className="nero-sobretitulo">Organización</p>
        <h1>Estructura de organización</h1>
        <p>Consulta la ficha de tu empresa.</p>
      </div></div>
      <Organizaciones key={usuario.membresiaId} usuario={usuario} />
  </>;
}

function Organizaciones({ usuario }: { usuario: UsuarioEmpresaApi }) {
  const { data, cargando, error, reintentar } = useConsultaApi(usuario.membresiaId, api.organizacion);
  const [editando, setEditando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const empresa = data?.organizacion;
  const puedeEditar = usuario.permisos.includes("organizacion.editar");
  if (cargando) return <Carga vista="tabla" etiqueta="Cargando organización" />;
  if (!empresa || empresa.id !== usuario.empresaId) return <section className="nero-tarjeta">
    <p role="alert">{error || "La organización no corresponde a tu sesión. Recarga la página."}</p>
    <button className="nero-boton nero-secundario" onClick={reintentar}>Reintentar</button>
  </section>;
  const contacto = { RUC: empresa.ruc, "Correo de la empresa": empresa.correoContacto, "Teléfono": empresa.telefono };
  const sedes = usuario.permisos.includes("sedes.consultar") && empresa.totalSedes !== undefined
    ? { Sedes: <Link className="nero-enlace" href="/empresa/organizacion/sedes">{empresa.totalSedes} {empresa.totalSedes === 1 ? "sede" : "sedes"}</Link> } : {};
  const procesos = usuario.permisos.includes("procesos.consultar") && usuario.permisos.includes("sedes.consultar") && empresa.totalProcesos !== undefined
    ? { Procesos: <Link className="nero-enlace" href="/empresa/organizacion/procesos">{empresa.totalProcesos} {empresa.totalProcesos === 1 ? "proceso" : "procesos"}</Link> } : {};
  const departamentos = usuario.permisos.includes("departamentos.consultar") && empresa.totalDepartamentos !== undefined
    ? { Departamentos: <Link className="nero-enlace" href="/empresa/organizacion/departamentos">{empresa.totalDepartamentos} {empresa.totalDepartamentos === 1 ? "departamento" : "departamentos"}</Link> } : {};
  const activos = usuario.permisos.includes("activos.consultar") && empresa.totalActivos !== undefined
    ? { Activos: <Link className="nero-enlace" href="/empresa/organizacion/activos">{empresa.totalActivos} {empresa.totalActivos === 1 ? "activo" : "activos"}</Link> } : {};
  return <>
    {mensaje && <p role="status" className="nero-tarjeta mb-4">{mensaje}</p>}
    <ListadoOrganizaciones empresa={empresa} columnas={{ ...contacto, ...sedes, ...procesos, ...departamentos, ...activos }}
      detalle={{ ...contacto, "Domicilio fiscal": empresa.direccion, "Moneda base": empresa.monedaBase, "Zona horaria": empresa.zonaHoraria }}
      editar={puedeEditar ? () => { setMensaje(""); setEditando(true); } : undefined} />
    {puedeEditar && editando && <EditarOrganizacion empresa={empresa} membresiaId={usuario.membresiaId}
      cerrar={() => setEditando(false)}
      actualizar={mensaje => { setEditando(false); setMensaje(mensaje); reintentar(); }} />}
  </>;
}

function EditarOrganizacion({ empresa, membresiaId, cerrar, actualizar }: {
  empresa: OrganizacionApi; membresiaId: string; cerrar: () => void; actualizar: (mensaje: string) => void;
}) {
  const [nombre, setNombre] = useState(empresa.nombreComercial ?? "");
  const [correo, setCorreo] = useState(empresa.correoContacto ?? "");
  const [telefono, setTelefono] = useState(empresa.telefono ?? "");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [conflicto, setConflicto] = useState(false);
  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (guardando || conflicto) return;
    if (telefono.trim() && !/^\+?[0-9() .-]*[0-9][0-9() .-]*$/.test(telefono.trim())) {
      setError("Revisa el teléfono. Usa números, espacios, guiones, paréntesis o el prefijo +.");
      return;
    }
    setGuardando(true);
    setError("");
    try {
      await api.editarOrganizacion({
        membresiaId, version: empresa.version, nombreComercial: nombre.trim() || null,
        correoContacto: correo.trim() || null, telefono: telefono.trim() || null,
      });
      actualizar("Cambios guardados en la organización.");
    } catch (e) {
      setConflicto(e instanceof ErrorHttp && (e.status === 409 || e.status === 403));
      setError(mensajeApi(e));
      setGuardando(false);
    }
  }
  return <ModalRegistro tituloId="titulo-editar" cerrar={cerrar}>
    <h2 id="titulo-editar" className="mb-2 text-xl font-semibold">Editar organización</h2>
    <p className="nero-texto-secundario mb-5">{empresa.razonSocial} · RUC {empresa.ruc}</p>
    <form onSubmit={guardar} aria-busy={guardando}>
      <fieldset className="nero-form-grid" disabled={guardando || conflicto}>
        <CampoOrganizacion campo="nombreComercial" valor={nombre} cambiar={setNombre} maxLength={160} />
        <CampoOrganizacion campo="correoContacto" valor={correo} cambiar={setCorreo} maxLength={254} />
        <CampoOrganizacion campo="telefono" valor={telefono} cambiar={setTelefono} maxLength={32} />
      </fieldset>
      {error && <p role="alert" className="nero-error">{error}</p>}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" disabled={guardando} className="nero-boton nero-secundario" onClick={cerrar}>Cancelar</button>
        {conflicto ? <button type="button" className="nero-boton" onClick={() => actualizar("")}>Recargar ficha</button>
          : <button className="nero-boton" disabled={guardando}>{guardando ? "Guardando…" : "Guardar cambios"}</button>}
      </div>
    </form>
  </ModalRegistro>;
}
