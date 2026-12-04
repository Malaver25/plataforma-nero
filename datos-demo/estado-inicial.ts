import { empresasDemo } from "./empresas";
import { usuariosDemo } from "./usuarios";
import { sedesDemo, procesosDemo, puestosDemo } from "./organizacion";
import { registrosIniciales } from "./registros";
import { crearContratistasDemo } from "./contratistas";
import type { EstadoDemo } from "../almacenamiento/modelo-demo";

// Solo se llama en el cliente: primera inicialización o restablecimiento explícito.
export function crearEstadoDemo(): EstadoDemo {
  return {
    estructura: structuredClone({ empresas: empresasDemo, usuarios: usuariosDemo, sedes: sedesDemo,
      procesos: procesosDemo, puestos: puestosDemo, empresaActual: "norte", usuarioActual: "admin-norte" }),
    modulos: { registros: [...structuredClone(registrosIniciales), ...crearContratistasDemo()], revisiones: [], configuraciones: {} },
  };
}
