"use client";

import { useState, type ReactNode, type FormEvent } from "react";
import { useModulosDemo, type Registro, type Valores } from "@/contexto/modulos-demo";
import { CamposVigencia } from "./documentacion-compartida";
import { ArchivosDemo } from "./archivos-demo";

// Los controles específicos de la entidad se suministran sin duplicar el flujo documental.
export function FormularioDocumentoContratista({ clave, registro, valores, mesesIniciales = "12", comprobante = false, limitarFin = false, children, cancelar, guardado }: {
  clave: string; registro?: Registro; valores: Valores; mesesIniciales?: string; comprobante?: boolean; limitarFin?: boolean; children: ReactNode; cancelar: () => void; guardado: () => void;
}) {
  const { guardar } = useModulosDemo();
  const [vigencia, setVigencia] = useState({ inicio: registro?.valores.inicioVigencia || "", meses: registro?.valores.meses || mesesIniciales, fin: registro?.valores.finVigencia || "" });
  const cantidad = Number(registro?.valores.evidencias ?? registro?.archivos.length ?? 0);
  const [evidencias, setEvidencias] = useState<File[]>(registro?.archivos.slice(0, cantidad) || []);
  const [pagos, setPagos] = useState<File[]>(registro?.archivos.slice(cantidad) || []);
  const [error, setError] = useState("");
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const resultado = guardar(clave, { id: registro?.id, nombre: registro?.nombre || "Documento de demostración", estado: "Pendiente de evaluación", valores: { ...registro?.valores, ...valores, inicioVigencia: vigencia.inicio, meses: vigencia.meses, finVigencia: vigencia.fin, evidencias: String(evidencias.length), pagos: String(pagos.length) }, archivos: [...evidencias, ...pagos] });
    if (resultado.error) setError(resultado.error); else guardado();
  }
  return <form onSubmit={enviar} className="space-y-4">{children}
    <CamposVigencia inicio={vigencia.inicio} meses={vigencia.meses} finEditable finGuardado={vigencia.fin} limitarFin={limitarFin} cambiar={setVigencia} />
    <ArchivosDemo etiqueta="Evidencia" archivos={evidencias} cambiar={setEvidencias} error={setError} />
    {comprobante && <><ArchivosDemo etiqueta="Comprobante de pago" archivos={pagos} cambiar={setPagos} error={setError} /><p>Hasta cinco archivos en total por documento.</p></>}
    {error && <p role="alert" className="nero-error">{error}</p>}<div className="nero-acciones"><button className="nero-boton">Guardar</button><button type="button" className="nero-boton nero-secundario" onClick={cancelar}>Cancelar</button></div>
  </form>;
}
