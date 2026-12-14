"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { ComprobandoSesion } from "@/componentes/estructura/comprobando-sesion";
import { Carga } from "@/componentes/estructura/skeleton";
import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useDemo } from "@/contexto/demostracion";
import { useModulosDemo } from "@/contexto/modulos-demo";
import { crearEstadoDemo } from "@/datos-demo/estado-inicial";
import { crearAlmacenIndexedDB, mensajeAlmacenamiento } from "@/almacenamiento/indexeddb-demo";
import { mismoEstado, type EstadoDemo } from "@/almacenamiento/modelo-demo";
import { ModalRegistro } from "@/componentes/modulos/acciones-registro";

const almacen = crearAlmacenIndexedDB();

function CargaInicialDemo() {
  return useSelectedLayoutSegment() === "login"
    ? <ComprobandoSesion />
    : <Carga vista="tarjetas" etiqueta="Recuperando datos locales" />;
}

/** Enlace de E/S entre los dos contextos existentes. No mantiene otro estado de negocio. */
export function PersistenciaDemo({ children }: { children: ReactNode }) {
  const { empresas, usuarios, sedes, procesos, puestos, empresaActual, usuarioActual, restaurarPersistencia: restaurarEstructura } = useDemo();
  const { persistencia: { registros, revisiones, configuraciones }, restaurarPersistencia: restaurarModulos } = useModulosDemo();
  const datos = useMemo<EstadoDemo>(() => ({ estructura: { empresas, usuarios, sedes, procesos, puestos, empresaActual, usuarioActual },
    modulos: { registros, revisiones, configuraciones } }), [empresas, usuarios, sedes, procesos, puestos, empresaActual, usuarioActual, registros, revisiones, configuraciones]);
  const [listo, setListo] = useState(false);
  const [estado, setEstado] = useState<"cargando" | "guardando" | "guardado" | "error">("cargando");
  const [error, setError] = useState("");
  const [intento, setIntento] = useState(0);
  const [confirmar, setConfirmar] = useState(false);
  const [restableciendo, setRestableciendo] = useState(false);
  const [generacion, setGeneracion] = useState(0);
  const revision = useRef("");
  const ultimo = useRef<EstadoDemo | null>(null);
  const encolado = useRef<EstadoDemo | null>(null);
  const cola = useRef<Promise<void>>(Promise.resolve());
  const bloqueado = useRef(false);
  const pendientes = useRef(0);
  // Sin una lectura válida no se puede garantizar el aislamiento del restablecimiento.
  const puedeRestablecer = listo && usuarios.some(u => u.id === usuarioActual && u.empresaId === empresaActual && u.rol === "Administrador");

  useEffect(() => {
    if (listo) return;
    let vigente = true;
    almacen.cargarOInicializar(crearEstadoDemo).then(lectura => {
      if (!vigente) return;
      revision.current = lectura.revision;
      ultimo.current = lectura.datos;
      restaurarEstructura(lectura.datos.estructura); restaurarModulos(lectura.datos.modulos);
      setListo(true); setEstado("guardado"); setError("");
    }).catch(problema => {
      if (vigente) { setEstado("error"); setError(mensajeAlmacenamiento(problema)); }
    });
    return () => { vigente = false; };
  }, [listo, intento, restaurarEstructura, restaurarModulos]);

  useEffect(() => {
    if (!listo || bloqueado.current || mismoEstado(ultimo.current, datos) || mismoEstado(encolado.current, datos)) return;
    encolado.current = datos;
    pendientes.current++;
    // Serializar escrituras evita que una operación lenta reemplace una posterior.
    cola.current = cola.current.then(async () => {
      try {
        if (bloqueado.current) return;
        setEstado("guardando");
        revision.current = await almacen.guardar(datos, revision.current);
        ultimo.current = datos;
      } catch (problema) {
        bloqueado.current = true;
        setError(mensajeAlmacenamiento(problema)); setEstado("error");
      } finally {
        pendientes.current--;
        if (!bloqueado.current && pendientes.current === 0) setEstado("guardado");
      }
    });
  }, [datos, listo, intento]);

  useEffect(() => {
    const antesDeSalir = (evento: BeforeUnloadEvent) => {
      if (pendientes.current || bloqueado.current) { evento.preventDefault(); evento.returnValue = ""; }
    };
    window.addEventListener("beforeunload", antesDeSalir);
    return () => window.removeEventListener("beforeunload", antesDeSalir);
  }, []);

  function reintentar() {
    bloqueado.current = false; encolado.current = null;
    setError(""); setEstado(listo ? mismoEstado(ultimo.current, datos) ? "guardado" : "guardando" : "cargando"); setIntento(i => i + 1);
  }
  async function restablecer() {
    if (!puedeRestablecer || restableciendo || bloqueado.current) return;
    setRestableciendo(true);
    try {
      await cola.current;
      if (bloqueado.current) throw new Error("Hay cambios sin guardar. Reintenta el almacenamiento antes de restablecer.");
      const lectura = await almacen.restablecer(empresaActual, revision.current);
      const inicial = lectura.datos;
      // No sustituir la interfaz hasta confirmar la transacción completa.
      revision.current = lectura.revision; ultimo.current = inicial; encolado.current = null; bloqueado.current = false;
      restaurarEstructura(inicial.estructura); restaurarModulos(inicial.modulos);
      setListo(true); setEstado("guardado"); setError(""); setConfirmar(false); setGeneracion(g => g + 1);
    } catch (problema) {
      bloqueado.current = true; setEstado("error"); setError(mensajeAlmacenamiento(problema));
    } finally { setRestableciendo(false); }
  }

  return <>
    <aside className="nero-demo flex flex-wrap items-center justify-between gap-2 px-4 py-2" aria-label="Almacenamiento de demostración">
      <div><strong>Almacenamiento local de demostración.</strong> Usa solo datos y archivos ficticios; no introduzcas datos reales, contraseñas ni tokens.
        <p className="text-sm">Este navegador conserva la demo. La separación por empresa no ofrece seguridad de producción.</p>
        <p role="status" aria-live="polite">{restableciendo ? "Restableciendo…" : estado === "guardado" ? "Cambios guardados en este navegador." : estado === "guardando" ? "Guardando… Espera antes de cerrar." : estado === "cargando" ? "Recuperando datos locales…" : "Cambios sin guardar. No cierres esta pestaña."}</p>
      </div>
      {puedeRestablecer && <button type="button" className="nero-boton nero-secundario" disabled={estado !== "guardado" || restableciendo} onClick={() => setConfirmar(true)}>Restablecer datos de demostración</button>}
    </aside>
    {error && <div role="alert" className="nero-error m-4"><p>{error}</p><p>La aplicación está bloqueada para evitar acumular cambios sin guardar. No se han eliminado los datos anteriores.</p><button type="button" className="nero-boton nero-secundario mt-2" disabled={restableciendo} onClick={reintentar}>Reintentar almacenamiento</button></div>}
    {!listo && !error && <Suspense fallback={<ComprobandoSesion />}><CargaInicialDemo /></Suspense>}
    {listo && <div key={generacion} inert={!!error || restableciendo} className="flex min-h-0 flex-1 flex-col">{children}</div>}
    {confirmar && <ModalRegistro tituloId="restablecer-demo" cerrar={() => { if (!restableciendo) setConfirmar(false); }}>
      <h2 id="restablecer-demo" className="text-xl font-semibold">Restablecer datos de demostración</h2>
      <p className="my-4">Se restablecerán únicamente los registros, adjuntos, versiones, historial, revisiones y configuraciones de módulos de la empresa activa: <strong>{empresas.find(e => e.id === empresaActual)?.nombreComercial}</strong>. Se conservarán su identidad, perfil, personas, sedes, procesos, puestos y los datos de las demás empresas. Si esta empresa no tiene ejemplos iniciales, sus módulos quedarán vacíos. Si las relaciones no permiten restaurar los ejemplos, la operación se bloqueará sin borrar datos.</p>
      <p>Esta acción no se puede deshacer. No afecta a otros navegadores ni a las preferencias visuales de localStorage. Las demás pestañas deberán recargarse.</p>
      <div className="mt-6 flex justify-end gap-3"><button autoFocus type="button" className="nero-boton nero-secundario" disabled={restableciendo} onClick={() => setConfirmar(false)}>Cancelar</button><button type="button" className="nero-boton" disabled={restableciendo || estado !== "guardado"} onClick={restablecer}>Confirmar restablecimiento de la empresa activa</button></div>
      {error && <p role="alert" className="nero-error mt-4">{error}</p>}
    </ModalRegistro>}
  </>;
}
