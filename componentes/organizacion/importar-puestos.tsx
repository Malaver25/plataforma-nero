"use client";

import { useState, type ChangeEvent } from "react";
import { useDemo } from "@/contexto/demostracion";
import type { ContextoExcelPuestos, VistaImportacion } from "./excel-puestos";

export default function ImportarPuestos({ empresa, cerrar, completado }: {
  empresa: ContextoExcelPuestos["empresa"];
  cerrar: () => void;
  completado: (cantidad: number) => void;
}) {
  const { sedes, procesos, puestos, importarPuestos } = useDemo();
  const contexto = { empresa, sedes, procesos, puestos };
  const [vista, setVista] = useState<VistaImportacion | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function descargarPlantilla() {
    setError("");
    setOcupado(true);
    try {
      const { crearPlantillaPuestos } = await import("./excel-puestos");
      const bytes = await crearPlantillaPuestos(contexto).xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = "aytana-plantilla-puestos.xlsx";
      enlace.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("No se pudo descargar la plantilla.");
    } finally {
      setOcupado(false);
    }
  }

  async function leerArchivo(event: ChangeEvent<HTMLInputElement>) {
    const archivo = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    setVista(null);
    setError("");
    if (!archivo) return;
    if (!/\.xlsx$/i.test(archivo.name) || archivo.size > 5 * 1024 * 1024) {
      setError("Selecciona un archivo .xlsx de hasta 5 MB.");
      return;
    }
    setOcupado(true);
    try {
      const { leerPuestosExcel } = await import("./excel-puestos");
      setVista(await leerPuestosExcel(await archivo.arrayBuffer(), contexto));
    } catch {
      setError("No se pudo leer el archivo. Comprueba que sea un Excel .xlsx válido.");
    } finally {
      setOcupado(false);
    }
  }

  function confirmar() {
    if (ocupado || !vista?.filas.length || vista.errores.length) return;
    const resultado = importarPuestos(vista.filas);
    if (resultado.errores.length) setVista({ ...vista, errores: resultado.errores });
    else completado(vista.filas.length);
  }

  return (
    <section className="nero-tarjeta nero-seccion" aria-labelledby="titulo-importar-puestos">
      <h2 id="titulo-importar-puestos">Importar puestos</h2>
      <p className="nero-demo">Organización: {empresa.nombreComercial || empresa.razonSocial}</p>
      <p className="nero-texto-secundario">
        Usa los códigos o nombres de la hoja Referencias para las sedes y los procesos. Separa varios procesos con punto y coma.
        Deja Organización vacía para usar la empresa activa. En Permisos, agrega una fila por puesto y función.
        Las funciones que no incluyas quedan con nivel «Sin acceso».
      </p>
      <div className="nero-acciones">
        <button className="nero-boton nero-secundario" type="button" disabled={ocupado} onClick={descargarPlantilla}>Descargar plantilla Excel</button>
      </div>
      <div className="nero-campo">
        <label htmlFor="archivo-puestos">Archivo Excel (.xlsx)</label>
        <input id="archivo-puestos" type="file" accept=".xlsx" disabled={ocupado} onChange={leerArchivo} />
      </div>
      {ocupado && <p role="status">Procesando archivo Excel…</p>}
      {error && <p className="nero-error" role="alert">{error}</p>}
      {vista && <>
        <h3 id="vista-previa-puestos">Vista previa · {vista.filas.length} puestos</h3>
        {vista.filas.length > 0 && <div className="nero-tabla">
          <table aria-labelledby="vista-previa-puestos">
            <thead><tr>{["Fila", "Nombre del puesto", "Sede", "Procesos", "Permisos indicados"].map(titulo => <th key={titulo} scope="col">{titulo}</th>)}</tr></thead>
            <tbody>{vista.filas.map(({ fila, sede, procesos, datos }) => (
              <tr key={fila}><td>{fila}</td><td>{datos.nombre || "Sin nombre"}</td><td>{sede || "—"}</td>
                <td>{procesos || "—"}</td><td>{Object.keys(datos.permisos).length}</td></tr>
            ))}</tbody>
          </table>
        </div>}
        {vista.errores.length > 0 && <div className="nero-error" role="alert">
          <p>Corrige el archivo y vuelve a seleccionarlo. La importación está bloqueada.</p>
          <ul className="list-disc pl-6">{vista.errores.map((mensaje, indice) => <li key={indice}>{mensaje}</li>)}</ul>
        </div>}
      </>}
      <div className="nero-acciones">
        <button className="nero-boton" type="button" disabled={ocupado || !vista?.filas.length || vista.errores.length > 0} onClick={confirmar}>Confirmar importación</button>
        <button className="nero-boton nero-secundario" type="button" onClick={cerrar}>Cancelar</button>
      </div>
    </section>
  );
}
