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
demo.puestos.push({ id: 'puesto', empresaId: 'norte', nombre: 'Puesto demo', permisos: {} });
const { ProveedorModulosDemo } = cargar(path.join(raiz, 'contexto/modulos-demo.tsx'));
const { claveConductor, tiposLicencia, documentosConductor, trabajadorConductor } = cargar(path.join(raiz, 'modulos/conductores-contratistas.ts'));
const { claveTrabajador, catalogoTrabajadores, resumenTrabajador } = cargar(path.join(raiz, 'modulos/trabajadores-contratistas.ts'));
const { modulos } = cargar(path.join(raiz, 'modulos/catalogo.ts'));
assert.equal(modulos.find(m => m.id === 'gosst-conductores').secciones.length, 6);
assert.equal(modulos.find(m => m.id === 'gosst-conductores').secciones.at(-1).id, 'configuracion');
let ctx;
function render() { cursor = 0; ctx = ProveedorModulosDemo({ children: null }).props.value; }
function guardar(clave, datos) { const r = ctx.guardar(clave, datos); assert.ok(r.id, r.error); render(); return ctx.registros.find(x => x.id === r.id); }
render();
const trabajador = guardar(claveTrabajador, { nombre: 'Trabajador Demo', estado: 'Activo', valores: { tipoDocumento: 'Otros', numeroDocumento: 'DEMO-1', nombre: 'Trabajador', apellidos: 'Demo', prevencionista: 'No', puesto: 'puesto', nacimiento: '1990-01-01' }, archivos: [] });
const datos = { nombre: 'No copiar', estado: 'Registrado', valores: { trabajador: trabajador.id, licencias: tiposLicencia.join('|') }, archivos: [] };
assert.ok(ctx.guardar(claveConductor, { ...datos, valores: { ...datos.valores, trabajador: 'externo' } }).error);
assert.ok(ctx.guardar(claveConductor, { ...datos, valores: { ...datos.valores, licencias: '' } }).error);
const conductor = guardar(claveConductor, datos);
assert.equal(Object.keys(conductor.valores).sort().join(','), 'licencias,trabajador');
assert.ok(ctx.guardar(claveConductor, datos).error);
assert.equal(trabajadorConductor(conductor, ctx.registros).nombre, trabajador.nombre);
const persona = catalogoTrabajadores(ctx.registros, demo.usuarios, 'norte').find(p => p.id === trabajador.id);
assert.equal(resumenTrabajador(persona, ctx.registros, '', '', '2026-01-01')[8], 'Sí');
const base = { nombre: 'Documento demo', estado: 'Pendiente de evaluación', valores: { conductor: conductor.id, tipoLicencia: tiposLicencia[0], inicioVigencia: '2026-01-01', meses: '12', finVigencia: '2027-02-01' }, archivos: [new File(['demo'], 'evidencia.txt')] };
let licencia;
for (const seccion of documentosConductor) {
  const clave = 'gosst-conductores/' + seccion;
  assert.ok(ctx.guardar(clave, { ...base, archivos: [] }).error);
  assert.ok(ctx.guardar(clave, { ...base, estado: 'Aprobado' }).error);
  assert.ok(ctx.guardar(clave, { ...base, valores: { ...base.valores, finVigencia: '2025-01-01' } }).error);
  assert.ok(ctx.guardar(clave, { ...base, valores: { ...base.valores, conductor: 'externo' } }).error);
  const doc = guardar(clave, base);
  const editado = guardar(clave, { ...doc, valores: { ...doc.valores, finVigencia: '2027-03-01' } });
  assert.equal(editado.valores.codigo, doc.valores.codigo); assert.equal(editado.valores.fechaRegistro, doc.valores.fechaRegistro);
  assert.equal(editado.valores.fechaEvaluacion, ''); assert.equal(editado.archivos[0].name, 'evidencia.txt');
  if (seccion === 'licencia') licencia = editado;
}
assert.ok(ctx.guardar('gosst-conductores/certificado-operador', { ...base, valores: { ...base.valores, tipoLicencia: tiposLicencia[1] } }).error);
guardar('gosst-conductores/certificado-operador', { ...base, valores: { ...base.valores, tipoLicencia: tiposLicencia[2] } });
assert.ok(ctx.guardar(claveConductor, { ...conductor, valores: { ...conductor.valores, licencias: tiposLicencia[1] } }).error);
assert.ok(ctx.eliminar(conductor.id)); assert.ok(ctx.eliminar(trabajador.id));
guardar(claveTrabajador, { ...trabajador, nombre: 'Nombre actualizado', estado: 'Inactivo' });
assert.equal(trabajadorConductor(conductor, ctx.registros).nombre, 'Nombre actualizado');
assert.equal(trabajadorConductor(conductor, ctx.registros).estado, 'Inactivo');
demo.usuarios[0].rol = 'Consulta'; render(); assert.ok(ctx.guardar(claveConductor, conductor).error); assert.ok(ctx.guardar(licencia.clave, licencia).error); assert.ok(ctx.eliminar(licencia.id));
demo.empresaActual = 'costa'; demo.usuarioActual = 'otro'; demo.usuarios.push({ id: 'otro', empresaId: 'costa', rol: 'Administrador' }); render();
assert.equal(ctx.registros.some(r => r.id === conductor.id), false); assert.ok(ctx.guardar(claveConductor, conductor).error); assert.ok(ctx.guardar(licencia.clave, licencia).error);
demo.empresaActual = 'norte'; demo.usuarioActual = 'autor'; demo.usuarios[0].rol = 'Administrador'; render();
for (const doc of ctx.registros.filter(r => r.valores.conductor === conductor.id)) { assert.equal(ctx.eliminar(doc.id), undefined); render(); }
assert.equal(ctx.eliminar(conductor.id), undefined); render();
assert.equal(resumenTrabajador(persona, ctx.registros, '', '', '2026-01-01')[8], 'No');
console.log('OK: conductores sin datos personales duplicados, documentos parametrizados, licencias, dependencias, edición, eliminación, empresa y resumen.');

