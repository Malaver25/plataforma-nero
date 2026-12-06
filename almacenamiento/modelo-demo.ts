import type { Empresa } from "../datos-demo/empresas";
import type { Usuario } from "../datos-demo/usuarios";
import type { Sede, Proceso, Puesto } from "../datos-demo/organizacion";
import type { Registro, RevisionLocal, Valores } from "../contexto/modulos-demo";

export type EstructuraDemo = {
  empresas: Empresa[]; usuarios: Usuario[]; sedes: Sede[]; procesos: Proceso[]; puestos: Puesto[];
  empresaActual: string; usuarioActual: string;
};
export type ModulosDemo = { registros: Registro[]; revisiones: RevisionLocal[]; configuraciones: Record<string, Valores> };
export type EstadoDemo = { estructura: EstructuraDemo; modulos: ModulosDemo };
export type LecturaDemo = { datos: EstadoDemo; revision: string };

/** Contrato independiente de React y del mecanismo de persistencia. */
export interface AlmacenDemo {
  cargarOInicializar: (crear: () => EstadoDemo) => Promise<LecturaDemo>;
  guardar: (datos: EstadoDemo, revision: string) => Promise<string>;
  restablecer: (empresaId: string, revision: string) => Promise<LecturaDemo>;
}

export function mismoEstado(a: EstadoDemo | null, b: EstadoDemo) {
  return !!a && a.estructura.empresas === b.estructura.empresas && a.estructura.usuarios === b.estructura.usuarios
    && a.estructura.sedes === b.estructura.sedes && a.estructura.procesos === b.estructura.procesos
    && a.estructura.puestos === b.estructura.puestos && a.estructura.empresaActual === b.estructura.empresaActual
    && a.estructura.usuarioActual === b.estructura.usuarioActual && a.modulos.registros === b.modulos.registros
    && a.modulos.revisiones === b.modulos.revisiones && a.modulos.configuraciones === b.modulos.configuraciones;
}
