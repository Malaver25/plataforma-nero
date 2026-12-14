"use client";

import { useEffect, useState } from "react";
import { api, mensajeApi } from "@/api/cliente";
import type { AdministradorInicial, OperacionInvitacion } from "@/api/contratos";
import { useAccesoApi } from "@/contexto/acceso-api";

const etiquetas = { sin_emitir: 'Sin emitir', vigente: 'Vigente', vencida: 'Vencida', aceptada: 'Aceptada', revocada: 'Revocada' };
export default function InvitacionInicial({ empresaId, administrador, actualizar }: {
  empresaId: string; administrador: AdministradorInicial | null; actualizar: (mensaje: string, fallo: boolean) => void;
}) {
  const usuario = useAccesoApi()?.usuario;
  const [operacion, seleccionar] = useState<OperacionInvitacion | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    if (!administrador?.gestionable || ocupado) return;
    const refrescar = () => actualizar('', false);
    const restante = administrador.estado === 'vigente' && administrador.expira
      ? Date.parse(administrador.expira) - Date.now() : 0;
    const timer = restante > 0 ? window.setTimeout(refrescar, restante + 500) : undefined;
    window.addEventListener('focus', refrescar);
    return () => { window.clearTimeout(timer); window.removeEventListener('focus', refrescar); };
  }, [administrador, actualizar, ocupado]);
  if (usuario?.ambito !== "global" || !usuario.permisos.includes("empresas.invitacion_inicial")) {
    return <p>No tienes permiso para gestionar la invitación inicial.</p>;
  }
  if (!administrador) return <p>Administrador inicial no disponible.</p>;
  const abierta = administrador.estado === 'vigente' || administrador.estado === 'vencida';
  const emitir = administrador.estado === 'sin_emitir' || administrador.estado === 'revocada';

  async function confirmar() {
    if (!operacion || ocupado) return;
    setOcupado(true);
    try {
      const resultado = await api.invitacionInicial(empresaId, operacion);
      if (operacion === "revocar") actualizar("Invitación revocada.", false);
      else if (resultado.invitacionId && resultado.expira) actualizar("Invitación emitida.", false);
      else actualizar("No se pudo confirmar la emisión.", true);
    } catch (e) {
      actualizar(mensajeApi(e), true);
    } finally {
      seleccionar(null);
      setOcupado(false);
    }
  }

  function preparar(accion: OperacionInvitacion) {
    seleccionar(accion);
  }

  return <div aria-busy={ocupado}>
    <dl className="nero-datos">
      <div><dt>Nombre completo</dt><dd>{administrador.nombre}</dd></div>
      <div><dt>Correo electrónico</dt><dd className="break-all">{administrador.correo}</dd></div>
      <div><dt>Invitación</dt><dd>{etiquetas[administrador.estado]}</dd></div>
      {abierta && administrador.expira && <div><dt>Vencimiento local</dt><dd>{new Date(administrador.expira).toLocaleString('es-PE')}</dd></div>}
    </dl>
    <p>El enlace de activación por correo tiene una vigencia de <strong>48 horas</strong> desde su emisión y es de un solo uso.</p>
    {administrador.estado === 'vencida' && <p>Reemplaza la invitación vencida para enviar un enlace nuevo.</p>}
    {operacion ? <>
      <p>{operacion === "emitir" ? "¿Emitir una invitación válida durante 48 horas?"
        : operacion === "revocar" ? "¿Invalidar el enlace actual?" : "¿Invalidar el enlace anterior y emitir uno nuevo?"}</p>
      <div className="nero-acciones">
        <button className="nero-boton" disabled={ocupado} onClick={confirmar}>{ocupado ? "Procesando…" : "Confirmar"}</button>
        <button className="nero-boton nero-secundario" disabled={ocupado} onClick={() => seleccionar(null)}>Cancelar</button>
      </div>
    </> : <div className="nero-acciones flex-wrap">
      <button className="nero-boton disabled:opacity-50" disabled={!administrador.gestionable || !emitir} onClick={() => preparar("emitir")}>Emitir invitación</button>
      <button className="nero-enlace disabled:opacity-50" disabled={!administrador.gestionable || !abierta} onClick={() => preparar("reemplazar")}>Reemplazar</button>
      <button className="nero-enlace disabled:opacity-50" disabled={!administrador.gestionable || !abierta} onClick={() => preparar("revocar")}>Revocar</button>
    </div>}
  </div>;
}
