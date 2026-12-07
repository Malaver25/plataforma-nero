import { buscarSeccion, modulos } from '../modulos/catalogo';
import type { Registro, Valores } from '../contexto/modulos-demo';

function idEjemplo(clave: string, indice = 0) { return "norte-" + clave.replace("/", "-") + "-" + indice; }
export const registrosIniciales: Registro[] = modulos.flatMap((modulo) => modulo.secciones.flatMap((seccion) =>
  (seccion.ejemplos || []).map((nombre, indice) => {
    const valores: Valores = {};
    for (const campo of seccion.campos || []) {
      if (campo.referencia) {
        const fijas: Record<string, string> = { usuarios: "admin-norte", sedes: "lima-norte", procesos: "gestion-norte" };
        valores[campo.id] = fijas[campo.referencia] || (buscarSeccion(campo.referencia)?.ejemplos?.length ? idEjemplo(campo.referencia) : "");
      } else if (campo.opciones) valores[campo.id] = campo.opciones[0];
      else if (campo.tipo === "casilla") valores[campo.id] = "no";
      else if (campo.tipo === "numero") valores[campo.id] = String(campo.minimo || 0);
      else if (campo.tipo === "fecha") valores[campo.id] = campo.id === "fechaFin" ? "2026-12-18" : "2026-11-19";
      else if (campo.id === "version") valores[campo.id] = "1.0";
      else if (campo.id === "codigo") valores[campo.id] = "DEMO-" + (indice + 1);
      else if (campo.tipo === "area") valores[campo.id] = "Contenido ficticio para revisar el flujo de trabajo.";
      else valores[campo.id] = "";
    }
    return { id: idEjemplo(modulo.id + "/" + seccion.id, indice), empresaId: "norte", clave: modulo.id + "/" + seccion.id, nombre, estado: seccion.estados?.[0] || "Pendiente", valores, archivado: false, archivos: [], historial: [] };
  })
));

