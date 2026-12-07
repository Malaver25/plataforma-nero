import { completarGestionDemo } from "./gestion-verificada";
import { empresasDemo } from "./empresas";
import { usuariosDemo } from "./usuarios";
import { sedesDemo, procesosDemo, puestosDemo } from "./organizacion";
import { registrosIniciales } from "./registros";
import { crearContratistasDemo } from "./contratistas";
import type { EstadoDemo } from "../almacenamiento/modelo-demo";
import { validarEstadoDemo } from "../almacenamiento/validacion-demo";

// Solo se llama en el cliente: primera inicialización o restablecimiento explícito.
export function crearEstadoDemo(): EstadoDemo {
  return {
    estructura: structuredClone({ empresas: empresasDemo, usuarios: usuariosDemo, sedes: sedesDemo,
      procesos: procesosDemo, puestos: puestosDemo, empresaActual: "norte", usuarioActual: "admin-norte" }),
    modulos: { registros: [...completarGestionDemo(structuredClone(registrosIniciales)), ...crearContratistasDemo()], revisiones: [], configuraciones: {} },
  };
}

/** Conserva identidad, personas y estructura compartida; reinicia solo contenido operativo. */
export function restablecerEmpresaDemo(actual: EstadoDemo, empresaId: string): EstadoDemo {
  validarEstadoDemo(actual);
  if (actual.estructura.empresaActual !== empresaId) throw new Error("La empresa activa ha cambiado. No se han restablecido datos.");
  const inicial = crearEstadoDemo();
  const datos: EstadoDemo = {
    estructura: actual.estructura,
    modulos: {
      registros: [...actual.modulos.registros.filter(r => r.empresaId !== empresaId), ...inicial.modulos.registros.filter(r => r.empresaId === empresaId)],
      revisiones: actual.modulos.revisiones.filter(r => r.empresaId !== empresaId),
      configuraciones: Object.fromEntries(Object.entries(actual.modulos.configuraciones).filter(([clave]) => !clave.startsWith(empresaId + ":"))),
    },
  };
  const conservados = new Set(datos.modulos.registros.map(r => r.id));
  const eliminados = new Set(actual.modulos.registros.filter(r => r.empresaId === empresaId && !conservados.has(r.id)).map(r => r.id));
  const referenciaEliminada = (valor: unknown): boolean => {
    if (typeof valor === "string") return valor.split("|").some(id => eliminados.has(id));
    if (Array.isArray(valor)) return valor.some(referenciaEliminada);
    if (valor && typeof valor === "object" && !(valor instanceof Blob)) return Object.entries(valor).some(([k, v]) => eliminados.has(k) || referenciaEliminada(v));
    return false;
  };
  if (referenciaEliminada({ estructura: datos.estructura, configuraciones: datos.modulos.configuraciones,
    registros: datos.modulos.registros, revisiones: datos.modulos.revisiones })) {
    throw new Error("Hay referencias conservadas a registros que se restablecerían. No se ha eliminado ningún dato.");
  }
  try { validarEstadoDemo(datos); }
  catch { throw new Error("No se puede restablecer esta empresa: los ejemplos iniciales no son compatibles con las relaciones actuales. No se ha eliminado ningún dato."); }
  return datos;
}
