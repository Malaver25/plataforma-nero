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
const reglas = cargar(path.join(raiz, 'modulos/trabajadores-contratistas.ts'));
const { claveTrabajador, catalogoTrabajadores, resumenTrabajador, edadTrabajador } = reglas;
let ctx;
function render() { cursor = 0; ctx = ProveedorModulosDemo({ children: null }).props.value; }
function guardar(clave, datos) { const r = ctx.guardar(clave, datos); assert.ok(r.id, r.error); render(); return ctx.registros.find(x => x.id === r.id); }
render();
const proyecto = guardar('gosst-proyectos/proyectos', { nombre: 'Proyecto demo', estado: 'En curso', valores: { codigo: 'P-1', contratista: 'Ficticia', fechaInicio: '2026-01-01', fechaFin: '2026-12-31', trabajadores: 'autor' }, archivos: [] });
const datos = { nombre: 'Nombre Apellido', estado: 'Activo', valores: { persona: 'autor', tipoDocumento: 'DNI', numeroDocumento: 'DEMO-1', nombre: 'Nombre', apellidos: 'Apellido', prevencionista: 'No', puesto: 'puesto', nacimiento: '1990-12-02', altoRiesgo: 'Trabajos en altura' }, archivos: [] };
const trabajador = guardar(claveTrabajador, datos);
assert.equal(ctx.registros.find(r => r.id === proyecto.id).valores.trabajadores, trabajador.id, 'Migra la asignación histórica de Personas sin duplicar');
assert.equal(catalogoTrabajadores(ctx.registros, demo.usuarios, 'norte').filter(p => p.valores.persona === 'autor').length, 1);
assert.ok(ctx.guardar(claveTrabajador, datos).error, 'No duplica documento/persona');
assert.ok(ctx.guardar(claveTrabajador, { ...datos, valores: { ...datos.valores, numeroDocumento: 'Otro', persona: 'externo' } }).error);
assert.ok(ctx.guardar(claveTrabajador, { ...trabajador, valores: { ...trabajador.valores, nacimiento: '2099-01-01' } }).error);
assert.equal(edadTrabajador('1990-12-02', '2026-12-01'), '35');
assert.equal(edadTrabajador('1990-12-02', '2026-12-02'), '36');
assert.equal(edadTrabajador('1990-12-02', ''), '');
const segundo = guardar(claveTrabajador, { ...datos, nombre: 'Segundo Apellido', estado: 'Inactivo', valores: { ...datos.valores, persona: '', nombre: 'Segundo', numeroDocumento: 'DEMO-2' } });
const archivo = new File(['demo'], 'evidencia-demo.txt');
const pago = new File(['demo'], 'pago-demo.txt');
const base = { nombre: 'Documento demo', estado: 'Pendiente de evaluación', valores: { trabajadores: trabajador.id + '|' + segundo.id, inicioVigencia: '2026-01-31', meses: '1', finVigencia: '2026-02-28', evidencias: '1', auxiliares: '0', pagos: '1' }, archivos: [archivo, pago] };
assert.ok(ctx.guardar('gosst-trabajadores/sctr', { ...base, valores: { ...base.valores, pagos: '0' }, archivos: [archivo] }).error);
assert.ok(ctx.guardar('gosst-trabajadores/sctr', { ...base, valores: { ...base.valores, trabajadores: 'externo' } }).error);
assert.ok(ctx.guardar('gosst-trabajadores/sctr', { ...base, estado: 'Aprobado' }).error);
assert.ok(ctx.guardar('gosst-trabajadores/sctr', { ...base, valores: { ...base.valores, finVigencia: '2025-01-01' } }).error);
let doc = guardar('gosst-trabajadores/sctr', base);
const codigo = doc.valores.codigo, fecha = doc.valores.fechaRegistro;
doc = guardar(doc.clave, { ...doc, valores: { ...doc.valores, finVigencia: '2026-03-05', observaciones: 'Observación de prueba' } });
assert.equal(doc.valores.codigo, codigo); assert.equal(doc.valores.fechaRegistro, fecha);
assert.equal(doc.archivos[1].name, 'pago-demo.txt');
const persona = catalogoTrabajadores(ctx.registros, demo.usuarios, 'norte').find(p => p.id === trabajador.id);
const resumen = resumenTrabajador(persona, ctx.registros, 'Empresa demo', 'Puesto demo', '2026-02-01');
assert.equal(resumen.length, 26); assert.equal(resumen[0], 'No verificado');
assert.ok(resumen[10].includes('Pendiente de evaluación') && resumen[10].includes('Vigente') && resumen[10].includes('Observación de prueba'));
assert.ok(ctx.eliminar(trabajador.id), 'Bloquea dependencias de documentos y proyectos');
for (const seccion of ['cargo-reglamento', 'epp', 'inducciones-sst', 'hoja-vida', 'capacitacion-alto-riesgo']) {
  const anual = ['cargo-reglamento', 'epp'].includes(seccion);
  const valores = { ...base.valores, trabajadores: trabajador.id, meses: anual ? '12' : '1', finVigencia: anual ? '2027-01-31' : '2026-02-28', pagos: '0', tipoCertificado: 'Texto demo provisional' };
  const d = guardar('gosst-trabajadores/' + seccion, { ...base, valores, archivos: [archivo] });
  if (anual) assert.ok(ctx.guardar(d.clave, { ...d, valores: { ...d.valores, finVigencia: '2027-02-01' } }).error);
}
assert.ok(ctx.guardar('gosst-trabajadores/capacitacion-alto-riesgo', { ...base, valores: { ...base.valores, trabajadores: trabajador.id, pagos: '0', tipoCertificado: 'Demo', meses: '3' }, archivos: [archivo] }).error);
const libre = guardar(claveTrabajador, { ...datos, nombre: 'Libre', valores: { ...datos.valores, persona: '', numeroDocumento: 'DEMO-3' } });
assert.equal(ctx.eliminar(libre.id), undefined); render(); assert.ok(!ctx.registros.some(r => r.id === libre.id));
const editado = guardar(claveTrabajador, { ...trabajador, nombre: 'Nombre actualizado', estado: 'Inactivo' });
assert.equal(ctx.registros.find(r => r.id === proyecto.id).valores.trabajadores, trabajador.id);
assert.equal(resumenTrabajador({ ...persona, estado: editado.estado }, ctx.registros, '', '', '2026-04-01')[0], 'Inactivo — acceso no habilitado');
demo.usuarios[0].rol = 'Consulta'; render(); assert.ok(ctx.guardar(claveTrabajador, datos).error); assert.ok(ctx.guardar(doc.clave, doc).error); assert.ok(ctx.eliminar(doc.id));
demo.empresaActual = 'costa'; demo.usuarioActual = 'otro'; demo.usuarios.push({ id: 'otro', empresaId: 'costa', rol: 'Administrador' }); render();
assert.ok(!ctx.registros.some(r => r.id === trabajador.id));
assert.ok(ctx.guardar(claveTrabajador, trabajador).error); assert.ok(ctx.guardar(doc.clave, doc).error);
assert.equal(catalogoTrabajadores(ctx.registros, demo.usuarios, 'costa').some(p => p.id === trabajador.id), false);
console.log('OK: trabajadores, vínculo único, asignación histórica, documentos, edición, archivos, vigencias, resumen, dependencias, permisos y aislamiento.');

