"use client";

import { useState } from "react";
import { useDemo } from "@/contexto/demostracion";
import { useModulosDemo, type Valores } from "@/contexto/modulos-demo";
import { claveConfiguracionPuestos } from "@/modulos/configuracion-puestos";
import { panelesCatalogo } from "@/modulos/personas-pendientes";
import GestorPersonas, { CampoInterno } from "./gestor-personas";
import type { Campo } from "@/modulos/catalogo";

const camposPanel: Record<string, Campo[]> = {
  "Carta Modelo": [{ id: "cartaModelo", etiqueta: "Plantilla de carta", tipo: "area", requerido: true }],
  "Contacto Organización": [{ id: "contactoNombre", etiqueta: "Nombre del contacto", requerido: true }, { id: "contactoCorreo", etiqueta: "Correo del contacto", tipo: "email", requerido: true }, { id: "contactoTelefono", etiqueta: "Teléfono" }, { id: "contactoInstrucciones", etiqueta: "Indicaciones para procesos de Personas", tipo: "area" }],
  "Alerta Nuevo Usuario": [{ id: "alertaAlta", etiqueta: "Mostrar avisos internos al crear una invitación", tipo: "casilla" }, { id: "alertaTexto", etiqueta: "Texto del aviso", tipo: "area" }],
};

export default function PanelConfiguracionPersonas({ apartado }: { apartado: string }) {
  const { empresaActual, usuarios } = useDemo();
  const { configuraciones, configurar } = useModulosDemo();
  const guardados = configuraciones[empresaActual + ":" + claveConfiguracionPuestos] || {};
  const [borrador, setBorrador] = useState<Valores | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");
  const valores = borrador ?? guardados;
  const catalogo = panelesCatalogo[apartado];
  const campos = camposPanel[apartado] || [];
  function guardar() {
    for (const c of campos) {
      if (c.requerido && !valores[c.id]?.trim()) { setError("Completa: " + c.etiqueta); return; }
      if (c.tipo === "email" && valores[c.id] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valores[c.id])) { setError("Revisa el correo del contacto."); return; }
    }
    const resultado = configurar(claveConfiguracionPuestos, { ...guardados, ...Object.fromEntries(campos.map(c => [c.id, valores[c.id] || (c.tipo === "casilla" ? "no" : "")])) });
    setError(resultado || ""); setMensaje(resultado ? "" : "Configuración guardada para esta empresa en la demostración.");
    if (!resultado) setBorrador(null);
  }
  return <section aria-label={apartado}>
    <p className="nero-demo">Propuesta funcional AYTANA. El PDF solo identifica este apartado, no sus reglas internas. Los cambios se conservan durante esta sesión de demostración.</p>
    {catalogo ? <GestorPersonas key={catalogo} seccionId={catalogo} /> : <><h3>{apartado}</h3>{campos.map(c => <CampoInterno key={c.id} campo={c} valor={valores[c.id] || ""} cambiar={v => { setBorrador({ ...valores, [c.id]: v }); setMensaje(""); setError(""); }} />)}<button type="button" className="nero-boton" onClick={guardar}>Guardar configuración</button><button type="button" className="nero-enlace ml-4" onClick={() => { setBorrador(null); setError(""); setMensaje("Cambios descartados."); }}>Descartar cambios</button></>}
    {apartado === "Carta Modelo" && guardados.cartaModelo && <details className="mt-4"><summary>Vista previa de la plantilla guardada</summary><p className="whitespace-pre-wrap">{guardados.cartaModelo}</p></details>}
    {apartado === "Alerta Nuevo Usuario" && <div className="mt-4"><h4>Avisos internos de esta sesión</h4><p>No se envían correos ni notificaciones externas.</p>{usuarios.filter(u => u.empresaId === empresaActual && u.avisoInterno).map(u => <p role="status" key={u.id}>{u.nombre}: {u.avisoInterno}</p>)}{!usuarios.some(u => u.empresaId === empresaActual && u.avisoInterno) && <p>No hay avisos. Los próximos usuarios añadidos con la opción activa aparecerán aquí.</p>}</div>}
    {apartado === "Preguntas Cuestionarios" && <p className="nero-texto-secundario">Crea primero el cuestionario en «Cuestionarios a Puestos». Desactivar una pregunta la quita de la lista activa y conserva su historial.</p>}
    {apartado === "Campos Adicionales Alta" && <p className="nero-texto-secundario">Los campos activos aparecen en Invitar usuario. Sus valores se consultan en Verificación de Accesos.</p>}
    {error && <p role="alert" className="nero-error">{error}</p>}{mensaje && <p role="status" className="nero-exito">{mensaje}</p>}
  </section>;
}
