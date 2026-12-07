// Comprueba reglas de negocio de la demostración sin navegador ni servicios externos.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const raiz = path.resolve(__dirname, '..');
const cache = new Map();
const estados = [];
let cursor = 0;
const demo = {
  empresaActual: 'norte', usuarioActual: 'autor',
  usuarios: ['autor', 'revisor', 'aprobador'].map(id => ({ id, nombre: id, empresaId: 'norte' })),
  sedes: [], procesos: [], puestos: [],
};
const react = {
  createContext: () => ({ Provider: 'provider' }),
  useContext: () => null, useCallback: fn => fn,
  useState: inicial => { const i = cursor++; if (!(i in estados)) estados[i] = inicial; return [estados[i], valor => { estados[i] = typeof valor === 'function' ? valor(estados[i]) : valor; }]; },
};
function cargar(archivo) {
  archivo = path.resolve(archivo);
  if (cache.has(archivo)) return cache.get(archivo);
  const exports = {};
  cache.set(archivo, exports);
  const source = fs.readFileSync(archivo, 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const resolver = nombre => {
    if (nombre === 'react') return react;
    if (nombre === 'react/jsx-runtime') return { jsx: (tipo, props) => ({ tipo, props }) };
    if (nombre === './demostracion') return { useDemo: () => demo };
    if (nombre.startsWith('.') || nombre.startsWith('@/')) {
      const base = nombre.startsWith('@/') ? path.join(raiz, nombre.slice(2)) : path.resolve(path.dirname(archivo), nombre);
      return cargar(['.ts', '.tsx'].map(e => base + e).find(fs.existsSync));
    }
    return require(nombre);
  };
  vm.runInNewContext(js, { exports, require: resolver, crypto: globalThis.crypto, File, Date, console }, { filename: archivo });
  return exports;
}

demo.usuarios[0].rol = 'Administrador';
const { ProveedorModulosDemo } = cargar(path.join(raiz, 'contexto/modulos-demo.tsx'));
let ctx;
function render() { cursor = 0; ctx = ProveedorModulosDemo({ children: null }).props.value; }
render();
const clave = 'gosst-proyectos/proyectos';
const datos = { nombre: 'Proyecto demo', estado: 'En curso', valores: { codigo: 'P-1', contratista: 'Contratista ficticia', fechaInicio: '2026-01-01', fechaFin: '2026-12-31', trabajadores: 'autor|revisor|autor' }, archivos: [] };
const creado = ctx.guardar(clave, datos); assert.ok(creado.id, creado.error); render();
let proyecto = ctx.registros.find(r => r.id === creado.id);
assert.equal(proyecto.valores.trabajadores, 'autor|revisor');
assert.ok(ctx.guardar(clave, datos).error);
assert.ok(ctx.guardar(clave, { ...proyecto, valores: { ...proyecto.valores, trabajadores: 'externo' } }).error);
assert.ok(ctx.guardar(clave, { ...proyecto, valores: { ...proyecto.valores, fechaFin: '2025-01-01' } }).error);
assert.ok(ctx.guardar(clave, { ...proyecto, valores: { ...proyecto.valores, correoSst: 'invalido' } }).error);
assert.ok(ctx.guardar(clave, { ...proyecto, valores: { ...proyecto.valores, responsableSst: 'Responsable demo', telefonoSst: '000', correoSst: 'sst@example.com' } }).id); render();
proyecto = ctx.registros.find(r => r.id === creado.id); assert.equal(proyecto.valores.correoSst, 'sst@example.com');
const doc = { nombre: 'IPERC demo', estado: 'Pendiente de evaluación', valores: { proyecto: proyecto.id, codigo: 'D-1', cantidadEvidencias: '1', fechaEvaluacion: '', observacion: 'Prueba' }, archivos: [new File(['e'], 'evidencia.txt'), new File(['p'], 'procedimiento.txt')] };
assert.ok(ctx.guardar('gosst-proyectos/iperc', { ...doc, archivos: [] }).error);
assert.ok(ctx.guardar('gosst-proyectos/iperc', { ...doc, archivos: doc.archivos.slice(0, 1) }).error);
assert.ok(ctx.guardar('gosst-proyectos/iperc', { ...doc, estado: 'Aprobado' }).error);
const envio = ctx.guardar('gosst-proyectos/iperc', doc); assert.ok(envio.id, envio.error); render();
assert.equal(ctx.registros.find(r => r.id === envio.id).archivos.length, 2);
assert.ok(ctx.eliminar(proyecto.id));
for (const seccion of ['plan-emergencia', 'pets']) assert.ok(ctx.guardar('gosst-proyectos/' + seccion, { ...doc, archivos: doc.archivos.slice(0, 1) }).id);
demo.usuarios[0].rol = 'Consulta'; render(); assert.ok(ctx.guardar(clave, proyecto).error);
demo.usuarios[0].rol = 'Administrador';
demo.empresaActual = 'costa'; demo.usuarios.push({ id: 'otro', empresaId: 'costa', rol: 'Administrador' }); demo.usuarioActual = 'otro'; render();
assert.equal(ctx.registros.some(r => r.id === proyecto.id), false);
assert.ok(ctx.guardar(clave, proyecto).error);
assert.ok(ctx.guardar('gosst-proyectos/iperc', doc).error);
const { columnasResumen, celdaCsv } = cargar(path.join(raiz, 'modulos/proyectos-contratistas.ts'));
assert.equal(columnasResumen.length, 26); assert.ok(celdaCsv('=1+1').startsWith('"\''));
console.log('OK: proyectos, SST, asignaciones, duplicados, referencias, fechas, evidencias, evaluacion pendiente, dependencias, permisos, aislamiento y CSV.');
