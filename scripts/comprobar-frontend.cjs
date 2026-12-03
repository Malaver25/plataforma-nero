// Verifica el catálogo y, opcionalmente, las rutas de la aplicación local.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const ts = require("typescript");
const raiz = path.resolve(__dirname, "../modulos");
const cache = new Map();
function cargar(nombre) {
  const archivo = path.resolve(raiz, nombre + ".ts");
  assert(archivo.startsWith(raiz + path.sep), "Importación fuera del catálogo");
  if (cache.has(archivo)) return cache.get(archivo);
  const exports = {};
  cache.set(archivo, exports);
  const js = ts.transpileModule(fs.readFileSync(archivo, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  vm.runInNewContext(js, { exports, require: (ruta) => cargar(ruta) }, { filename: archivo });
  return exports;
}
const { modulos, rutaSeccion, seccionesPrincipales, configuracionesEspecializadas } = cargar("catalogo");
const { capacitacionesGosst, grupoGosst } = cargar("gosst");
assert.equal(modulos.length, 24);
assert.equal(new Set(modulos.map(m => m.id)).size, 24);
assert.equal(modulos.filter(m => !m.id.startsWith("gosst-")).length, 16);
const cantidadesGosst = { indicadores: 5, proyectos: 6, trabajadores: 15, documentos: 2, conductores: 6, vehiculos: 12, equipos: 4, comunicacion: 2 };
for (const [id, cantidad] of Object.entries(cantidadesGosst)) {
  const modulo = modulos.find(m => m.id === "gosst-" + id);
  assert(modulo, "Módulo GOSST ausente: " + id);
  assert.equal(seccionesPrincipales(modulo).length, cantidad);
  for (const s of modulo.secciones) {
    if ((id === "comunicacion" && s.id === "inicio") || (id === "indicadores" && s.id !== "configuracion")) {
      assert.equal(s.modo, "lectura");
      continue;
    }
    if (id === "proyectos" && s.id !== "configuracion") continue;
    if (id === "equipos" && s.id !== "configuracion") {
      assert(s.campos.length > 0 && !s.modo && !s.ejemplos.length);
      continue;
    }
    if (id === "vehiculos" && s.id !== "configuracion") {
      if (s.id === "poliza-trec") assert.equal(s.modo, "lectura");
      else assert(s.campos.length > 0 && !s.modo && !s.ejemplos.length);
      continue;
    }
    if (id === "conductores" && s.id !== "configuracion") {
      assert(s.campos.length > 0 && !s.modo && !s.ejemplos.length);
      continue;
    }
    if (id === "documentos" && s.id === "clinica") {
      assert(s.campos.length > 0 && !s.modo && !s.ejemplos.length);
      continue;
    }
    if (id === "trabajadores" && ["registro", "hoja-vida", "sctr", "cargo-reglamento", "epp", "inducciones-sst", "capacitacion-alto-riesgo"].includes(s.id)) {
      assert(s.campos.length > 0 && !s.modo && !s.ejemplos.length);
      continue;
    }
    assert.equal(s.modo, "informacion", "GOSST solo ofrece información en fase 1");
    assert(!s.campos?.length && !s.ejemplos?.length && !s.propia, "Sin formularios ni datos ficticios nuevos");
  }
}
const trabajadoresGosst = modulos.find(m => m.id === "gosst-trabajadores");
assert.equal(trabajadoresGosst.secciones.length, 19, "18 apartados funcionales más Configuración");
assert.equal(trabajadoresGosst.secciones.at(-1).id, "configuracion");
assert.equal(capacitacionesGosst.vistas.length, 5);
for (const vista of capacitacionesGosst.vistas) {
  assert(trabajadoresGosst.secciones.some(s => s.id === vista.id));
  assert.equal(grupoGosst(trabajadoresGosst.id, vista.id).id, "capacitaciones");
}
assert.equal(seccionesPrincipales(trabajadoresGosst).at(-2).titulo, "Registros de capacitación");
const { gruposPersonas, grupoPersonas } = cargar("navegacion-personas");
const personas = modulos.find(modulo => modulo.id === "personas");
assert.deepEqual(Array.from(seccionesPrincipales(personas), s => s.titulo), [
  "Puestos", "Usuarios y Personas", "Documentación Personas", "Mis Documentos",
  "Evaluaciones Puntuales", "Campus Virtual", "Acciones Formativas", "Analytics",
  "Verificación de Accesos", "Log de Accesos", "Mapa de Permisos", "Configuración",
]);
for (const seccion of personas.secciones) assert(grupoPersonas(seccion.id), "Vista de Personas sin grupo: " + seccion.id);
for (const grupo of gruposPersonas) for (const vista of grupo.vistas || []) {
  assert(personas.secciones.some(s => s.id === vista.id), "Ruta interna inexistente: " + vista.id);
  assert.equal(grupoPersonas(vista.id).id, grupo.id, "Grupo incorrecto: " + vista.id);
}
assert.equal(grupoPersonas("configuracion-puestos").id, "configuracion");
assert.equal(grupoPersonas("accesos").id, "configuracion");
assert.equal(personas.secciones.find(s => s.id === "log-accesos").modo, "especial");
const { grupoOrganizacion, vistaOrganizacion, vistasProcesosDepartamentos } = cargar("navegacion-organizacion");
const organizacion = modulos.find(m => m.id === "organizacion");
assert.deepEqual(Array.from(seccionesPrincipales(organizacion), s => s.titulo), ["Normas y objetivos", "Estructura de organización", "Personalización de interfaz", "Configuración"]);
assert.deepEqual(Array.from(grupoOrganizacion("").vistas, v => v.titulo), ["Organizaciones", "Sedes", "Procesos y departamentos"]);
assert.deepEqual(Array.from(vistasProcesosDepartamentos, v => v.titulo), ["Procesos", "Departamentos", "Activos"]);
for (const s of organizacion.secciones) assert(grupoOrganizacion(s.id), "Vista de Organización sin grupo: " + s.id);
for (const id of ["procesos", "departamentos", "activos"]) { assert.equal(grupoOrganizacion(id).id, ""); assert.equal(vistaOrganizacion(id), "procesos"); }
assert(!configuracionesEspecializadas(organizacion).some(s => s.id === "personalizacion"), "No duplica Personalización en Configuración");
const claves = new Set();
const rutas = [];
for (const modulo of modulos) {
  assert(modulo.secciones.length, "Módulo vacío: " + modulo.id);
  const principales = seccionesPrincipales(modulo);
  assert.equal(principales.filter(s => s.id === "configuracion").length, 1, "Configuración única: " + modulo.id);
  assert.equal(principales.at(-1).id, "configuracion", "Configuración al final: " + modulo.id);
  assert.equal(principales.at(-1).titulo, "Configuración", "Título de configuración: " + modulo.id);
  for (const ajuste of configuracionesEspecializadas(modulo)) {
    assert(!principales.includes(ajuste), "Ajuste especializado como pestaña principal: " + modulo.id + "/" + ajuste.id);
  }
  for (const seccion of modulo.secciones) {
    const clave = modulo.id + "/" + seccion.id;
    assert(!claves.has(clave), "Pestaña duplicada: " + clave);
    claves.add(clave);
    const ids = (seccion.campos || []).map((campo) => campo.id);
    assert.equal(ids.length, new Set(ids).size, "Campos duplicados: " + clave);
    if (!seccion.modo && !seccion.propia) assert(seccion.estados?.length, "Faltan estados: " + clave);
    rutas.push({ url: rutaSeccion(modulo.id, seccion.id), titulo: seccion.titulo });
  }
}
for (const modulo of modulos) for (const seccion of modulo.secciones) for (const campo of seccion.campos || []) {
  if (campo.referencia) assert(claves.has(campo.referencia) || ["sedes", "procesos", "usuarios", "puestos", "trabajadores-compatibles"].includes(campo.referencia), "Referencia inexistente: " + campo.referencia);
}
async function main() {
  const base = process.argv[2];
  let comprobadas = 0;
  if (base) {
    const pendientes = [...rutas];
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (pendientes.length) {
        const ruta = pendientes.shift();
        const response = await fetch(new URL(ruta.url, base), { signal: AbortSignal.timeout(30000) });
        const html = await response.text();
        const contenido = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
        assert.equal(response.status, 200, ruta.url + ": HTTP " + response.status);
        assert(!contenido.includes("Pestaña no encontrada"), ruta.url + ": ruta no resuelta");
        assert(!html.includes("NEXT_HTTP_ERROR_FALLBACK;500"), ruta.url + ": error del servidor");
        assert(contenido.includes("<h1"), ruta.url + ": falta contenido de la página");
        comprobadas++;
      }
    }));
  }
  console.log(JSON.stringify({ modulos: modulos.length, pestanas: rutas.length, rutasComprobadas: comprobadas, catalogo: "OK" }, null, 2));
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
