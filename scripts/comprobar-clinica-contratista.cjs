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
const { claveClinica, filtrarClinicas } = cargar(path.join(raiz, 'modulos/clinica-contratista.ts'));
const { modulos } = cargar(path.join(raiz, 'modulos/catalogo.ts'));
const modulo = modulos.find(m => m.id === 'gosst-documentos');
assert.equal(modulo.secciones.length, 2);
assert.equal(modulo.secciones.at(-1).id, 'configuracion');
let ctx;
function render() { cursor = 0; ctx = ProveedorModulosDemo({ children: null }).props.value; }
render();
const archivo = new File(['demo'], 'certificado-demo.txt');
const datos = { nombre: 'Clinica demo', estado: 'Pendiente de evaluación', valores: { razonSocial: 'Clinica demo', inicioVigencia: '2024-02-29', finVigencia: '2025-02-28', meses: '12' }, archivos: [archivo] };
function guardar(datos) { const r = ctx.guardar(claveClinica, datos); assert.ok(r.id, r.error); render(); return ctx.registros.find(x => x.id === r.id); }
for (const cambio of [{ archivos: [] }, { archivos: [archivo, archivo] }, { estado: 'Aprobado' }, { valores: { ...datos.valores, finVigencia: '2025-03-01' } }, { valores: { ...datos.valores, meses: '1' } }, { valores: { ...datos.valores, razonSocial: ' ' } }]) assert.ok(ctx.guardar(claveClinica, { ...datos, ...cambio }).error);
const creado = guardar(datos);
assert.equal(creado.valores.fechaEvaluacion, ''); assert.equal(creado.archivos[0], archivo);
assert.ok(ctx.guardar(claveClinica, datos).error, 'Duplicado bloqueado');
const reemplazo = new File(['demo nuevo'], 'nuevo-certificado.txt');
const editado = guardar({ ...creado, valores: { ...creado.valores, razonSocial: 'Clinica corregida', codigo: 'alterado', fechaRegistro: '1900-01-01' }, archivos: [reemplazo] });
assert.equal(editado.valores.codigo, creado.valores.codigo);
assert.equal(editado.valores.fechaRegistro, creado.valores.fechaRegistro);
assert.equal(editado.nombre, 'Clinica corregida'); assert.equal(editado.archivos[0], reemplazo);
assert.equal(editado.versiones[0].archivos[0], archivo);
const fechas = [
  { ...editado, id: 'vigente', valores: { ...editado.valores, fechaRegistro: '2026-01-01T00:00:00Z', inicioVigencia: '2026-01-01', finVigencia: '2027-01-01' } },
  { ...editado, id: 'futuro', valores: { ...editado.valores, fechaRegistro: '2026-02-01T00:00:00Z', inicioVigencia: '2027-01-01', finVigencia: '2028-01-01' } },
  { ...editado, id: 'vencido', valores: { ...editado.valores, fechaRegistro: '2025-01-01T00:00:00Z', inicioVigencia: '2024-01-01', finVigencia: '2025-01-01' } },
];
const todos = { evaluacion: '', vigencia: '' };
assert.equal(filtrarClinicas(fechas, todos, '2026-06-01').registros.length, 3);
for (const estado of ['Vigente', 'Futura', 'Vencida']) assert.equal(filtrarClinicas(fechas, { ...todos, vigencia: estado }, '2026-06-01').registros.length, 1);
assert.equal(filtrarClinicas(fechas, { ...todos, evaluacion: 'Observado' }, '2026-06-01').registros.length, 0);
const intervalo = filtrarClinicas(fechas, { ...todos, desde: '2026-02-01', hasta: '2026-02-01' }, '2026-06-01');
assert.equal(intervalo.registros[0].id, 'futuro'); assert.equal(intervalo.fueraIntervalo, 1);
assert.equal(filtrarClinicas(fechas, { ...todos, desde: '2028-01-01' }, '2026-06-01').fueraIntervalo, 2);
assert.equal(filtrarClinicas(fechas, todos, '').fueraIntervalo, 0);
demo.usuarios[0].rol = 'Consulta'; render(); assert.ok(ctx.guardar(claveClinica, editado).error); assert.ok(ctx.eliminar(editado.id));
demo.empresaActual = 'costa'; demo.usuarioActual = 'otro'; demo.usuarios.push({ id: 'otro', empresaId: 'costa', rol: 'Administrador' }); render();
assert.equal(ctx.registros.some(r => r.id === editado.id), false); assert.ok(ctx.guardar(claveClinica, editado).error); assert.ok(ctx.eliminar(editado.id));
demo.empresaActual = 'norte'; demo.usuarioActual = 'autor'; demo.usuarios[0].rol = 'Administrador'; render();
assert.equal(ctx.eliminar(editado.id), undefined); render(); assert.ok(!ctx.registros.some(r => r.id === editado.id));
console.log('OK: Clínica DIGESA, CRUD, archivos/versiones, año bisiesto, duplicados, filtros, aviso fuera de rango, permisos y empresa.');

