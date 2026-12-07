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
const { claveVehiculo, tiposVehiculo, mesesVehiculo, filtrarVehiculos } = cargar(path.join(raiz, 'modulos/vehiculos-contratistas.ts'));
const { modulos } = cargar(path.join(raiz, 'modulos/catalogo.ts'));
const { finVigencia } = cargar(path.join(raiz, 'modulos/vigencia-documental.ts'));
const modulo = modulos.find(m => m.id === 'gosst-vehiculos');
assert.equal(modulo.secciones.length, 12); assert.equal(modulo.secciones.at(-1).id, 'configuracion');
let ctx;
function render() { cursor = 0; ctx = ProveedorModulosDemo({ children: null }).props.value; }
function guardar(clave, datos) { const r = ctx.guardar(clave, datos); assert.ok(r.id, r.error); render(); return ctx.registros.find(x => x.id === r.id); }
render();
const proyecto = guardar('gosst-proyectos/proyectos', { nombre: 'Proyecto demo', estado: 'En curso', valores: { codigo: 'P-V', contratista: 'Demo', fechaInicio: '2026-01-01', fechaFin: '2026-12-31' }, archivos: [] });
const datos = { nombre: 'DEMO-001', estado: 'Registrado', valores: { placa: 'DEMO-001', tipo: tiposVehiculo[0], marca: 'Marca demo', anio: '2020', detalle: 'Solo prueba', proyecto: proyecto.id }, archivos: [] };
const vehiculo = guardar(claveVehiculo, datos);
assert.ok(ctx.guardar(claveVehiculo, { ...datos, valores: { ...datos.valores, placa: ' demo 001 ' } }).error);
assert.ok(ctx.guardar(claveVehiculo, { ...datos, valores: { ...datos.valores, placa: 'DEMO-002', proyecto: 'externo' } }).error);
assert.ok(ctx.guardar(claveVehiculo, { ...vehiculo, valores: { ...vehiculo.valores, anio: '2020.5' } }).error);
assert.ok(ctx.guardar(claveVehiculo, { ...vehiculo, valores: { ...vehiculo.valores, anio: '9999' } }).error);
assert.ok(ctx.eliminar(proyecto.id), 'Proyecto con vehículo dependiente');
const archivo = new File(['demo'], 'evidencia.txt'), pago = new File(['demo'], 'pago.txt');
const documentos = modulo.secciones.filter(s => !['registro','poliza-trec','configuracion'].includes(s.id));
assert.equal(documentos.length, 9);
let documento;
for (const seccion of documentos) {
  const meses = mesesVehiculo(seccion.id), inicio = '2024-02-29', fin = finVigencia(inicio, Number(meses));
  assert.equal(meses, seccion.id === 'operatividad' ? '6' : '12');
  const conPago = seccion.id === 'poliza-todo-riesgo';
  const d = { nombre: 'Documento demo', estado: 'Pendiente de evaluación', valores: { vehiculo: vehiculo.id, inicioVigencia: inicio, finVigencia: fin, meses, evidencias: '1', pagos: conPago ? '1' : '0' }, archivos: conPago ? [archivo, pago] : [archivo] };
  const clave = 'gosst-vehiculos/' + seccion.id;
  assert.ok(ctx.guardar(clave, { ...d, archivos: [] }).error);
  assert.ok(ctx.guardar(clave, { ...d, estado: 'Aprobado' }).error);
  assert.ok(ctx.guardar(clave, { ...d, valores: { ...d.valores, finVigencia: '2028-01-01' } }).error);
  assert.ok(ctx.guardar(clave, { ...d, valores: { ...d.valores, finVigencia: '2023-01-01' } }).error);
  if (conPago) assert.ok(ctx.guardar(clave, { ...d, valores: { ...d.valores, pagos: '0' }, archivos: [archivo] }).error);
  const creado = guardar(clave, d);
  documento = guardar(clave, { ...creado, valores: { ...creado.valores, finVigencia: '2024-07-01' } });
  assert.equal(documento.valores.codigo, creado.valores.codigo); assert.equal(documento.valores.fechaRegistro, creado.valores.fechaRegistro);
  assert.equal(documento.archivos.length, d.archivos.length); assert.equal(documento.versiones[0].archivos[0], archivo);
}
assert.ok(ctx.guardar('gosst-vehiculos/poliza-trec', documento).error, 'No inventa formulario TREC');
assert.ok(ctx.eliminar(vehiculo.id), 'Bloquea dependencias documentales');
const nuevo = guardar(claveVehiculo, { ...vehiculo, valores: { ...vehiculo.valores, placa: 'DEMO-009', marca: 'Marca editada' } });
const filtro = { busqueda: 'demo009', evaluacion: '', vigencia: '', desde: '', hasta: '' };
assert.equal(filtrarVehiculos(ctx.registros, 'registro', filtro, '2024-03-01')[0].id, nuevo.id);
assert.equal(filtrarVehiculos(ctx.registros, 'soat', { ...filtro, vigencia: 'Vigente' }, '2024-03-01').length, 1);
assert.equal(filtrarVehiculos(ctx.registros, 'soat', { ...filtro, vigencia: 'Futura' }, '2024-01-01').length, 1);
assert.equal(filtrarVehiculos(ctx.registros, 'soat', { ...filtro, vigencia: 'Vencida' }, '2025-01-01').length, 1);
assert.equal(filtrarVehiculos(ctx.registros, 'soat', { ...filtro, evaluacion: 'Aprobado' }, '2024-03-01').length, 0);
assert.equal(filtrarVehiculos(ctx.registros, 'soat', { ...filtro, desde: '2099-01-01' }, '2024-03-01').length, 0);
demo.usuarios[0].rol = 'Consulta'; render(); assert.ok(ctx.guardar(claveVehiculo, nuevo).error); assert.ok(ctx.guardar(documento.clave, documento).error); assert.ok(ctx.eliminar(documento.id));
demo.empresaActual = 'costa'; demo.usuarioActual = 'otro'; demo.usuarios.push({ id: 'otro', empresaId: 'costa', rol: 'Administrador' }); render();
assert.ok(!ctx.registros.some(r => r.id === nuevo.id)); assert.ok(ctx.guardar(claveVehiculo, nuevo).error); assert.ok(ctx.guardar(documento.clave, documento).error);
demo.empresaActual = 'norte'; demo.usuarioActual = 'autor'; demo.usuarios[0].rol = 'Administrador'; render();
for (const r of ctx.registros.filter(r => r.valores.vehiculo === nuevo.id)) { assert.equal(ctx.eliminar(r.id), undefined); render(); }
assert.equal(ctx.eliminar(nuevo.id), undefined); render();
console.log('OK: vehículos, placas, proyectos, 9 documentos, TREC sin formulario, plazos, pago, archivos, edición, filtros, dependencias, permisos y aislamiento.');

