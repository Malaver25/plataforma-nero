import type { EstadoDemo } from "./modelo-demo";
import { buscarSeccion } from "../modulos/catalogo";

export function objeto(valor: unknown): valor is Record<string, unknown> {
  return !!valor && typeof valor === "object" && !Array.isArray(valor);
}
function exigir(condicion: unknown): asserts condicion {
  if (!condicion) throw new Error("El almacenamiento demo contiene datos incompatibles o incompletos. No se ha sobrescrito.");
}
function cadenas(valor: unknown): valor is Record<string, string> {
  return objeto(valor) && Object.values(valor).every(v => typeof v === "string");
}
function lista(valor: unknown): asserts valor is Record<string, unknown>[] {
  exigir(Array.isArray(valor) && valor.every(objeto));
}
function entidades(valor: unknown): asserts valor is (Record<string, unknown> & { id: string })[] {
  lista(valor);
  exigir(valor.every(r => typeof r.id === "string" && r.id.length > 0));
  exigir(new Set(valor.map(r => r.id)).size === valor.length);
}

/** Verifica el contenedor y los vínculos estructurales antes de restaurar los contextos. */
export function validarEstadoDemo(valor: unknown): asserts valor is EstadoDemo {
  exigir(objeto(valor) && objeto(valor.estructura) && objeto(valor.modulos));
  const e = valor.estructura, m = valor.modulos;
  exigir(Object.keys(valor).every(k => ["estructura", "modulos"].includes(k)));
  exigir(Object.keys(e).every(k => ["empresas", "usuarios", "sedes", "procesos", "puestos", "empresaActual", "usuarioActual"].includes(k)));
  exigir(Object.keys(m).every(k => ["registros", "revisiones", "configuraciones"].includes(k)));
  entidades(e.empresas); entidades(e.usuarios); entidades(e.sedes); entidades(e.procesos); entidades(e.puestos);
  entidades(m.registros); entidades(m.revisiones);
  exigir(typeof e.empresaActual === "string" && typeof e.usuarioActual === "string");
  exigir(e.empresas.some(r => r.id === e.empresaActual));
  exigir(e.usuarios.some(r => r.id === e.usuarioActual && r.empresaId === e.empresaActual));
  for (const empresa of e.empresas) {
    exigir(["razonSocial", "nombreComercial", "ruc", "administrador", "correo"].every(k => typeof empresa[k] === "string"));
    exigir(["Activa", "Pendiente"].includes(String(empresa.estado)) && cadenas(empresa.perfil));
  }
  for (const grupo of [e.usuarios, e.sedes, e.procesos, e.puestos]) exigir(grupo.every(r => typeof r.nombre === "string"));
  for (const u of e.usuarios) exigir(typeof u.correo === "string" && typeof u.principal === "boolean" && ["Administrador", "Operador", "Consulta"].includes(String(u.rol)) && ["Activo", "Pendiente"].includes(String(u.estado)));
  for (const revision of m.revisiones) exigir(["usuarioId", "revisorId", "fecha", "nota"].every(k => typeof revision[k] === "string"));
  for (const grupo of [e.usuarios, e.sedes, e.procesos, e.puestos, m.registros, m.revisiones]) {
    exigir(grupo.every(r => e.empresas instanceof Array && e.empresas.some(empresa => empresa.id === r.empresaId)));
  }
  for (const p of e.procesos) {
    exigir(e.sedes.some(s => s.id === p.sedeId && s.empresaId === p.empresaId));
    exigir(!p.padreId || e.procesos.some(padre => padre.id === p.padreId && padre.empresaId === p.empresaId));
    exigir(!p.adjunto || p.adjunto instanceof File);
  }
  for (const p of e.puestos) {
    exigir(e.sedes.some(s => s.id === p.sedeId && s.empresaId === p.empresaId));
    exigir(Array.isArray(p.procesoIds) && p.procesoIds.every(id => e.procesos instanceof Array && e.procesos.some(proceso => proceso.id === id && proceso.empresaId === p.empresaId)));
    exigir(cadenas(p.permisos));
  }
  for (const u of e.usuarios) exigir(!u.puestoId || e.puestos.some(p => p.id === u.puestoId && p.empresaId === u.empresaId));
  for (const r of m.registros) {
    exigir(typeof r.clave === "string" && typeof r.nombre === "string" && typeof r.estado === "string" && typeof r.archivado === "boolean" && cadenas(r.valores));
    exigir(Array.isArray(r.archivos) && r.archivos.every(a => a instanceof File));
    lista(r.historial);
    exigir(r.historial.every(h => typeof h.fecha === "string" && typeof h.accion === "string"));
    for (const campo of buscarSeccion(r.clave)?.campos || []) {
      if (!campo.referencia || !r.valores[campo.id]) continue;
      const catalogos: Record<string, Record<string, unknown>[]> = { usuarios: e.usuarios, sedes: e.sedes, procesos: e.procesos, puestos: e.puestos,
        "trabajadores-compatibles": [...e.usuarios, ...m.registros.filter(t => t.clave === "gosst-trabajadores/registro")] };
      const destinos = catalogos[campo.referencia] || m.registros.filter(t => t.clave === campo.referencia);
      exigir(r.valores[campo.id].split("|").every(id => destinos.some(t => t.id === id && t.empresaId === r.empresaId)));
    }
    if (r.versiones !== undefined) {
      lista(r.versiones);
      exigir(r.versiones.every(v => typeof v.fecha === "string" && typeof v.nombre === "string" && typeof v.estado === "string" && cadenas(v.valores) && Array.isArray(v.archivos) && v.archivos.every(a => a instanceof File)));
    }
  }
  exigir(objeto(m.configuraciones) && Object.values(m.configuraciones).every(cadenas));
}

// No se serializan formularios de contraseña, credenciales ni tokens.
const clavesPrivadas = /^(password|passwd|contraseña|contrasena|token|accessToken|refreshToken|authorization|apiKey|secret|credentials|credenciales)$/i;
export function codificar(valor: unknown): unknown {
  if (valor instanceof File) return { $archivoDemo: 1, contenido: valor.slice(), nombre: valor.name, tipo: valor.type, modificado: valor.lastModified };
  if (Array.isArray(valor)) return valor.map(codificar);
  if (objeto(valor)) {
    if (Object.getPrototypeOf(valor) !== Object.prototype) throw new Error("Tipo de dato no admitido en el almacenamiento demo.");
    return Object.fromEntries(Object.entries(valor).map(([clave, v]) => {
      if (clavesPrivadas.test(clave)) throw new Error("No se permite guardar contraseñas, credenciales ni tokens en la demostración.");
      return [clave, codificar(v)];
    }));
  }
  if (valor === undefined || valor === null || ["string", "number", "boolean"].includes(typeof valor)) return valor;
  throw new Error("Tipo de dato no admitido en el almacenamiento demo.");
}
export function decodificar(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(decodificar);
  if (objeto(valor)) {
    if (valor.$archivoDemo === 1) {
      exigir(valor.contenido instanceof Blob && typeof valor.nombre === "string" && typeof valor.tipo === "string" && typeof valor.modificado === "number");
      return new File([valor.contenido], valor.nombre, { type: valor.tipo, lastModified: valor.modificado });
    }
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, decodificar(v)]));
  }
  return valor;
}
