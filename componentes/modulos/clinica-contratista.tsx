"use client";

import { useSearchParams } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { useDemo } from "@/contexto/demostracion";
import { useModulosDemo, type Registro } from "@/contexto/modulos-demo";
import { claveClinica, filtrarClinicas } from "@/modulos/clinica-contratista";
import { fechaValida, finVigencia } from "@/modulos/vigencia-documental";
import { AccionesRegistro, DetalleDatos, ModalRegistro } from "./acciones-registro";
import { ArchivosDemo } from "./archivos-demo";
import { CamposVigencia, FiltrosDocumentales, IndicadoresDocumento, type FiltroDocumental } from "./documentacion-compartida";
import { useFechaActual } from "./fecha-actual";

const filtroInicial: FiltroDocumental = { busqueda: "", evaluacion: "", vigencia: "", desde: "", hasta: "" };
export default function ClinicaContratista() {
  const { registros, eliminar } = useModulosDemo();
  const { usuarios, usuarioActual, empresaActual, puestos } = useDemo();
  const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
  const permisos = puestos.find(p => p.id === usuario?.puestoId && p.empresaId === empresaActual)?.permisos;
  const nivel = permisos?.[claveClinica] || permisos?.["gosst-documentos"];
  const editar = usuario?.rol === "Administrador" || (usuario?.rol === "Operador" && ["Edición", "Revisión", "Aprobación"].includes(nivel || ""));
  const parametros = useSearchParams();
  const solicitado = parametros.get("registrar");
  const anterior = registros.find(r => !r.archivado && r.clave === claveClinica && r.id === parametros.get("anterior"));
    const [editor, setEditor] = useState<{ inicial?: string; registro?: Registro } | null>(() => editar && solicitado === empresaActual ? { inicial: anterior?.valores.razonSocial } : null);
  const [borrador, setBorrador] = useState(filtroInicial);
  const [aplicado, setAplicado] = useState(filtroInicial);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [pagina, setPagina] = useState(1);
  const hoy = useFechaActual();
  const id = useId();
  const resultado = filtrarClinicas(registros, aplicado, hoy);
  const paginas = Math.max(1, Math.ceil(resultado.registros.length / 10));
  const actual = Math.min(pagina, paginas);
  function aplicar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if ((borrador.desde && !fechaValida(borrador.desde)) || (borrador.hasta && !fechaValida(borrador.hasta)) || (borrador.desde && borrador.hasta && borrador.desde > borrador.hasta)) { setError("Revisa el rango de fechas de registro."); return; }
    setAplicado({ ...borrador }); setPagina(1); setError("");
  }
  return <section className="nero-tarjeta"><h1>Clínica (Certificación DIGESA)</h1><p className="nero-texto-secundario">Documentos de la empresa activa en demostración. Guardar no aprueba ni verifica la certificación.</p>
    {mensaje && <p role="status">{mensaje}</p>}
    {editar && <button className="nero-boton" onClick={() => { setEditor({}); setMensaje(""); }}>Registrar certificado DIGESA</button>}
    <form onSubmit={aplicar} className="my-5 space-y-3">
      <FiltrosDocumentales valor={borrador} cambiar={setBorrador} evaluaciones={[...new Set(["Pendiente de evaluación", ...registros.filter(r => r.clave === claveClinica).map(r => r.estado)])]} fechasRegistro mostrarBusqueda={false} opcionesVigencia={[{ id: "Vigente", nombre: "Vigentes" }, { id: "Futura", nombre: "Vigencia futura" }, { id: "Vencida", nombre: "No vigentes" }]} />
      {error && <p role="alert" className="nero-error">{error}</p>}
      <div className="nero-acciones"><button className="nero-boton">Aplicar</button><button type="button" className="nero-boton nero-secundario" onClick={() => { setBorrador({ ...aplicado }); setError(""); }}>Cancelar</button></div>
    </form>
    {!!resultado.fueraIntervalo && <p role="status" className="my-4 rounded-lg bg-amber-100 p-3 text-amber-900">Hay {resultado.fueraIntervalo} certificado(s) vigente(s) o de vigencia futura fuera del intervalo de fechas de registro aplicado. Este aviso considera todos los certificados de esta empresa, independientemente del filtro de evaluación.</p>}
    <div className="overflow-x-auto"><table className="nero-tabla"><thead><tr>{["Código", "Razón social", "Fechas de vigencia", "Certificado", "Estado de evaluación", "Fecha de registro", "Observaciones", "Acciones"].map(c => <th key={c}>{c}</th>)}</tr></thead><tbody>{resultado.registros.slice((actual - 1) * 10, actual * 10).map(r => <tr key={r.id}>
      <td>{r.valores.codigo}</td><td>{r.valores.razonSocial}</td><td>{r.valores.inicioVigencia} — {r.valores.finVigencia}<IndicadoresDocumento evaluacion={r.estado} inicio={r.valores.inicioVigencia} fin={r.valores.finVigencia} /></td><td><DetalleDatos datos={{ Certificado: r.archivos[0] }} /></td><td>{r.estado}</td><td>{r.valores.fechaRegistro}</td><td>{r.valores.observaciones || "Sin observaciones"}</td><td><AccionesRegistro nombre={r.nombre} detalle={<DetalleDatos datos={{ Código: r.valores.codigo, "Razón social": r.valores.razonSocial, "Inicio de vigencia": r.valores.inicioVigencia, "Último día de vigencia": r.valores.finVigencia, Evaluación: r.estado, "Fecha de evaluación": r.valores.fechaEvaluacion || "Sin evaluar", "Fecha de registro": r.valores.fechaRegistro, Observaciones: r.valores.observaciones || "Sin observaciones", Certificado: r.archivos[0], Historial: r.historial }} />} editar={editar && r.estado === "Pendiente de evaluación" ? () => setEditor({ registro: r }) : undefined} eliminar={usuario?.rol === "Administrador" ? () => eliminar(r.id) : undefined} /></td>
    </tr>)}</tbody></table></div>
    {!resultado.registros.length && <p>No hay certificados que coincidan con los filtros aplicados.</p>}
    <div className="nero-acciones"><span>{resultado.registros.length} de {resultado.total} registros · Página {actual} de {paginas}</span><button className="nero-boton nero-secundario" disabled={actual <= 1} onClick={() => setPagina(actual - 1)}>Anterior</button><button className="nero-boton nero-secundario" disabled={actual >= paginas} onClick={() => setPagina(actual + 1)}>Siguiente</button></div>
    {editor && <ModalRegistro tituloId={id} cerrar={() => setEditor(null)}><h2 id={id}>{editor.registro ? "Editar" : "Registrar"} certificado DIGESA</h2><FormularioClinica inicial={editor.inicial} registro={editor.registro} cancelar={() => setEditor(null)} guardado={() => { setEditor(null); setMensaje("Certificado guardado en la demostración, pendiente de evaluación."); }} /></ModalRegistro>}
  </section>;
}

function FormularioClinica({ inicial, registro, cancelar, guardado }: { inicial?: string; registro?: Registro; cancelar: () => void; guardado: () => void }) {
  const { guardar } = useModulosDemo();
  const [inicio, setInicio] = useState(registro?.valores.inicioVigencia || "");
  const [razonSocial, setRazonSocial] = useState(registro?.valores.razonSocial || inicial || "");
  const [archivos, setArchivos] = useState<File[]>(registro?.archivos || []);
  const [error, setError] = useState("");
  const id = useId();
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const resultado = guardar(claveClinica, { id: registro?.id, nombre: razonSocial, estado: "Pendiente de evaluación", valores: { ...registro?.valores, razonSocial, inicioVigencia: inicio, meses: "12", finVigencia: finVigencia(inicio, 12) }, archivos });
    if (resultado.error) setError(resultado.error); else guardado();
  }
  return <form onSubmit={enviar} className="space-y-4">
    <details className="rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">Fecha de certificación DIGESA</summary><p>Consulta la fecha consignada en el certificado de la clínica para registrar su vigencia. Este acceso es informativo; la demostración no consulta DIGESA ni comprueba la autenticidad del archivo.</p></details>
    <CamposVigencia inicio={inicio} meses="12" opciones={[{ id: "12", nombre: "1 año" }]} duracionFija cambiar={v => setInicio(v.inicio)} />
    <div className="nero-campo"><label htmlFor={id}>Razón social de la clínica *</label><input id={id} required maxLength={160} value={razonSocial} onChange={e => setRazonSocial(e.target.value)} /></div>
    <ArchivosDemo etiqueta="Certificado DIGESA" archivos={archivos} cambiar={setArchivos} error={setError} /><p>Adjunta un único certificado, de hasta 10 MB. Para reemplazarlo, quita el archivo anterior.</p>
    {error && <p role="alert" className="nero-error">{error}</p>}<div className="nero-acciones"><button className="nero-boton">Guardar</button><button className="nero-boton nero-secundario" type="button" onClick={cancelar}>Cancelar</button></div>
  </form>;
}
