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
const { claveEquipo, columnasEquipo, resumenEquipo } = cargar(path.join(raiz, 'modulos/equipos-contratistas.ts'));
const { filtrarVehiculos, mesesVehiculo } = cargar(path.join(raiz, 'modulos/vehiculos-contratistas.ts'));
const { modulos } = cargar(path.join(raiz, 'modulos/catalogo.ts'));
const { crearPdfFicha } = cargar(path.join(raiz, 'componentes/organizacion/pdf-puesto.ts'));
const modulo = modulos.find(m => m.id === 'gosst-equipos');
assert.equal(modulo.secciones.map(s => s.id).join(','), 'inicio,operatividad,inspeccion,configuracion');
assert.equal(mesesVehiculo('operatividad'), '6'); assert.equal(mesesVehiculo('inspeccion'), '12');
let ctx;
function render() { cursor = 0; ctx = ProveedorModulosDemo({ children: null }).props.value; }
function guardar(clave, datos) { const r = ctx.guardar(clave, datos); assert.ok(r.id, r.error); render(); return ctx.registros.find(x => x.id === r.id); }
render();
const proyecto = guardar('gosst-proyectos/proyectos', { nombre: 'Proyecto demo', estado: 'En curso', valores: { codigo: 'P-E', contratista: 'Demo', fechaInicio: '2026-01-01', fechaFin: '2026-12-31' }, archivos: [] });
const datos = { nombre: 'EQ-001', estado: 'Registrado', valores: { codigo: 'EQ-001', tipo: 'Equipo', descripcion: 'Compresor demo', anio: '2020', proyecto: proyecto.id }, archivos: [] };
const equipo = guardar(claveEquipo, datos);
assert.ok(ctx.guardar(claveEquipo, { ...datos, valores: { ...datos.valores, codigo: ' eq-001 ' } }).error);
assert.ok(ctx.guardar(claveEquipo, { ...datos, valores: { ...datos.valores, codigo: 'OTRO', proyecto: 'externo' } }).error);
assert.ok(ctx.guardar(claveEquipo, { ...equipo, valores: { ...equipo.valores, anio: '2020.5' } }).error);
assert.ok(ctx.guardar(claveEquipo, { ...equipo, valores: { ...equipo.valores, tipo: 'Vehículo' } }).error);
assert.ok(ctx.eliminar(proyecto.id));
const sinDocumentos = resumenEquipo(equipo, ctx.registros, '2026-02-01');
assert.equal(sinDocumentos.length, 8); assert.equal(sinDocumentos[6], 'Sin documento'); assert.equal(sinDocumentos[7], 'Sin documento'); assert.ok(sinDocumentos[0].startsWith('No habilitado'));
const archivo = new File(['demo'], 'evidencia.txt');
for (const seccion of ['operatividad', 'inspeccion']) {
  const clave = 'gosst-equipos/' + seccion;
  const d = { nombre: 'Documento demo', estado: 'Pendiente de evaluación', valores: { equipo: equipo.id, inicioVigencia: '2026-01-01', meses: mesesVehiculo(seccion), finVigencia: seccion === 'operatividad' ? '2026-07-01' : '2027-01-01', evidencias: '1', pagos: '0' }, archivos: [archivo] };
  assert.ok(ctx.guardar(clave, { ...d, archivos: [] }).error);
  assert.ok(ctx.guardar(clave, { ...d, valores: { ...d.valores, equipo: proyecto.id } }).error);
  assert.ok(ctx.guardar(clave, { ...d, estado: 'Aprobado' }).error);
  assert.ok(ctx.guardar(clave, { ...d, valores: { ...d.valores, finVigencia: '2025-01-01' } }).error);
  const doc = guardar(clave, d);
  const editado = guardar(clave, { ...doc, valores: { ...doc.valores, finVigencia: '2026-06-01' } });
  assert.equal(editado.valores.codigo, doc.valores.codigo); assert.equal(editado.valores.fechaRegistro, doc.valores.fechaRegistro);
  assert.equal(editado.archivos[0], archivo); assert.equal(editado.versiones[0].archivos[0], archivo);
}
assert.ok(ctx.eliminar(equipo.id));
const filtro = { busqueda: 'compresor', evaluacion: '', vigencia: '', desde: '', hasta: '' };
assert.equal(filtrarVehiculos(ctx.registros, 'inicio', filtro, '', true).length, 1);
assert.equal(filtrarVehiculos(ctx.registros, 'inicio', { ...filtro, busqueda: 'eq' }, '', true).length, 0);
assert.equal(filtrarVehiculos(ctx.registros, 'inicio', { ...filtro, busqueda: 'EQ-001' }, '', true)[0].id, equipo.id);
assert.equal(filtrarVehiculos(ctx.registros, 'operatividad', { ...filtro, vigencia: 'Vigente' }, '2026-02-01', true).length, 1);
assert.equal(filtrarVehiculos(ctx.registros, 'operatividad', { ...filtro, desde: '2099-01-01' }, '2026-02-01', true).length, 0);
const resumen = resumenEquipo(equipo, ctx.registros, '2026-02-01'); assert.ok(resumen[6].includes('Pendiente de evaluación')); assert.ok(resumen[7].includes('Vigente')); assert.ok(resumen[0].startsWith('No habilitado'));
const pdf = crearPdfFicha('Equipos demo', [{ titulo: 'DEMO', campos: columnasEquipo.map((c, i) => [c, resumen[i]]) }, { titulo: 'Actividad extensa', campos: [['Detalle', 'Actividad de demostración. '.repeat(300)]] }], { titulo: 'Consolidado de equipos', pie: 'DEMO' });
assert.ok(pdf.getNumberOfPages() > 1); assert.ok(Buffer.from(pdf.output('arraybuffer')).subarray(0, 5).equals(Buffer.from('%PDF-')));
assert.ok(Buffer.from(crearPdfFicha('Puesto demo', []).output('arraybuffer')).includes(Buffer.from('Ficha de puesto')), 'Conserva el título de Puestos');
demo.usuarios[0].rol = 'Consulta'; render(); assert.ok(ctx.guardar(claveEquipo, equipo).error); assert.ok(ctx.eliminar(equipo.id));
demo.empresaActual = 'costa'; demo.usuarioActual = 'otro'; demo.usuarios.push({ id: 'otro', empresaId: 'costa', rol: 'Administrador' }); render(); assert.ok(!ctx.registros.some(r => r.id === equipo.id)); assert.ok(ctx.guardar(claveEquipo, equipo).error);
demo.empresaActual = 'norte'; demo.usuarioActual = 'autor'; demo.usuarios[0].rol = 'Administrador'; render();
for (const d of ctx.registros.filter(r => r.valores.equipo === equipo.id)) { assert.equal(ctx.eliminar(d.id), undefined); render(); }
assert.equal(ctx.eliminar(equipo.id), undefined); render();
console.log('OK: equipos, documentos, filtros, no habilitación automática, dependencias, permisos, aislamiento y PDF multipágina.');

