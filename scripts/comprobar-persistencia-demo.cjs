// IndexedDB simulado: prueba transacciones y contextos; no sustituye Chromium real.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { IDBFactory, IDBObjectStore } = require('fake-indexeddb');
require.extensions['.ts'] = (mod, archivo) => mod._compile(ts.transpileModule(fs.readFileSync(archivo, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText.replace(/require\("@\/([^\"]+)"\)/g, (_, ruta) => `require(${JSON.stringify(path.resolve(__dirname, '..', ruta))})`), archivo);
const { crearAlmacenIndexedDB, mensajeAlmacenamiento, ConflictoDemo } = require('../almacenamiento/indexeddb-demo.ts');
const { crearEstadoDemo } = require('../datos-demo/estado-inicial.ts');
const { codificar } = require('../almacenamiento/validacion-demo.ts');
const fabrica = new IDBFactory();
const repositorio = (nombre = 'prueba') => crearAlmacenIndexedDB(nombre, () => fabrica);

function contextos() {
  const estados = { estructura: [], modulos: [] };
  let activo, cursor, demo, modulos;
  const react = { createContext: () => ({ Provider: 'provider' }), useContext: () => null, useCallback: fn => fn,
    useState: inicial => { const lista = estados[activo], i = cursor++; if (!(i in lista)) lista[i] = inicial;
      return [lista[i], cambio => { lista[i] = typeof cambio === 'function' ? cambio(lista[i]) : cambio; }]; } };
  function cargar(relativa) {
    const archivo = path.resolve(__dirname, '..', relativa), exports = {};
    const js = ts.transpileModule(fs.readFileSync(archivo, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    const resolver = nombre => nombre === 'react' ? react : nombre === 'react/jsx-runtime' ? { jsx: (_, props) => ({ props }) }
      : nombre === './demostracion' ? { useDemo: () => demo }
      : require(nombre.startsWith('@/') ? path.resolve(__dirname, '..', nombre.slice(2)) : nombre.startsWith('.') ? path.resolve(path.dirname(archivo), nombre) : nombre);
    new Function('exports', 'require', js)(exports, resolver);
    return exports;
  }
  const { ProveedorDemo } = cargar('contexto/demostracion.tsx');
  const { ProveedorModulosDemo } = cargar('contexto/modulos-demo.tsx');
  function render() {
    activo = 'estructura'; cursor = 0; demo = ProveedorDemo({ children: null }).props.value;
    activo = 'modulos'; cursor = 0; modulos = ProveedorModulosDemo({ children: null }).props.value;
    return { demo, modulos };
  }
  return { render, restaurar(datos) { render(); demo.restaurarPersistencia(datos.estructura); modulos.restaurarPersistencia(datos.modulos); return render(); },
    datos() { render(); const estructura = Object.fromEntries(['empresas', 'usuarios', 'sedes', 'procesos', 'puestos', 'empresaActual', 'usuarioActual'].map(k => [k, demo[k]])); return { estructura, modulos: modulos.persistencia }; } };
}

async function escribirSobre(nombre, sobre) {
  await new Promise((resolve, reject) => {
    const peticion = fabrica.open(nombre, 1);
    peticion.onupgradeneeded = () => peticion.result.createObjectStore('instantaneas');
    peticion.onsuccess = () => {
      const db = peticion.result, tx = db.transaction('instantaneas', 'readwrite');
      tx.objectStore('instantaneas').put(sobre, 'demostracion');
      tx.oncomplete = () => { db.close(); resolve(); }; tx.onabort = () => { db.close(); reject(tx.error); };
    };
    peticion.onerror = () => reject(peticion.error);
  });
}

async function main() {
  let llamadas = 0;
  const crear = () => { llamadas++; return crearEstadoDemo(); };
  const [a, b] = await Promise.all([repositorio().cargarOInicializar(crear), repositorio().cargarOInicializar(crear)]);
  assert.equal(llamadas, 1, 'Inicialización concurrente y StrictMode no duplican semillas');
  assert.equal(a.revision, b.revision);
  const app = contextos();
  let { modulos } = app.restaurar(a.datos);
  const alta = modulos.guardar('gosst-proyectos/proyectos', { nombre: 'Proyecto persistido', estado: 'En curso', valores: { codigo: 'P-PERSISTENCIA', contratista: 'Ejemplo ficticio', fechaInicio: '2026-01-01', fechaFin: '2027-01-01' }, archivos: [] });
  assert.ok(alta.id, alta.error);
  modulos = app.render().modulos;
  const archivo = new File(['contenido ficticio A'], 'igual.txt', { type: 'text/plain', lastModified: 12345 });
  const archivo2 = new File(['contenido ficticio B'], 'igual.txt', { type: 'text/plain', lastModified: 54321 });
  const doc = modulos.guardar('gosst-proyectos/iperc', { nombre: 'IPERC de prueba', estado: 'Pendiente de evaluación', valores: { proyecto: alta.id, codigo: 'DOC-PERSISTENCIA', cantidadEvidencias: '1', fechaEvaluacion: '' }, archivos: [archivo, archivo2] });
  assert.ok(doc.id, doc.error);
  modulos = app.render().modulos;
  assert(modulos.eliminar(alta.id), 'Conserva dependencias antes de guardar');
  let proyecto = modulos.registros.find(r => r.id === alta.id);
  assert.ok(modulos.guardar(proyecto.clave, { ...proyecto, nombre: 'Proyecto editado' }).id);
  modulos = app.render().modulos; modulos.archivar(doc.id);
  let datos = app.datos();
  // Adjuntos de estructura y versiones también sobreviven, incluidos nombres repetidos.
  datos.estructura.procesos = datos.estructura.procesos.map((p, i) => i ? p : { ...p, adjunto: archivo });
  const registroDoc = datos.modulos.registros.find(r => r.id === doc.id);
  registroDoc.versiones = [{ fecha: '2026-01-01', nombre: 'Versión anterior', estado: 'Pendiente', valores: {}, archivos: [archivo2] }];
  const revision = await repositorio().guardar(datos, a.revision);
  const lectura = await repositorio().cargarOInicializar(() => { throw new Error('No regenerar'); });
  assert.equal(lectura.revision, revision);
  const reabierta = contextos();
  modulos = reabierta.restaurar(lectura.datos).modulos;
  proyecto = modulos.registros.find(r => r.id === alta.id);
  assert.equal(proyecto.nombre, 'Proyecto editado');
  const recuperado = modulos.registros.find(r => r.id === doc.id);
  assert.equal(recuperado.archivado, true);
  assert(recuperado.archivos.every(f => f instanceof File));
  assert.equal(await recuperado.archivos[0].text(), 'contenido ficticio A');
  assert.equal(await recuperado.archivos[1].text(), 'contenido ficticio B');
  assert.equal(recuperado.archivos[0].name, recuperado.archivos[1].name);
  assert.equal(recuperado.archivos[0].lastModified, 12345);
  assert.equal(recuperado.archivos[0].type, 'text/plain');
  assert.equal(await recuperado.versiones[0].archivos[0].text(), 'contenido ficticio B');
  assert.equal(await lectura.datos.estructura.procesos[0].adjunto.text(), 'contenido ficticio A');
  assert(modulos.eliminar(alta.id), 'Los archivados siguen bloqueando dependencias');
  assert.equal(modulos.eliminar(doc.id), undefined);
  modulos = reabierta.render().modulos;
  assert.equal(modulos.eliminar(alta.id), undefined);
  const revEliminacion = await repositorio().guardar(reabierta.datos(), revision);
  const despues = await repositorio().cargarOInicializar(crear);
  assert(!despues.datos.modulos.registros.some(r => r.id === alta.id || r.id === doc.id));
  assert.equal(llamadas, 1);
  const { demo } = reabierta.render();
  assert.ok(demo.aceptarUsuario('admin-costa').id);
  let costa = reabierta.render().modulos;
  assert(costa.registros.every(r => r.empresaId === 'costa'));
  const norte = despues.datos.modulos.registros.find(r => r.clave === 'gosst-proyectos/proyectos');
  assert(costa.guardar(norte.clave, { ...norte, nombre: 'Cruce prohibido' }).error);
  const revisionCosta = await repositorio().guardar(reabierta.datos(), revEliminacion);
  const persistidaCosta = await repositorio().cargarOInicializar(crear);
  assert.equal(persistidaCosta.datos.estructura.empresaActual, 'costa');
  assert(persistidaCosta.datos.modulos.registros.some(r => r.empresaId === 'norte'), 'Guarda todo el contexto, no solo la empresa visible');
  await assert.rejects(repositorio().guardar(a.datos, a.revision), ConflictoDemo);

  // Un fallo de cuota aborta la transacción y conserva la revisión anterior.
  const put = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function () { throw new DOMException('cuota', 'QuotaExceededError'); };
  try {
    await assert.rejects(repositorio().guardar(persistidaCosta.datos, revisionCosta), e => e.name === 'QuotaExceededError');
    await assert.rejects(repositorio().restablecer('costa', revisionCosta), e => e.name === 'QuotaExceededError');
  } finally { IDBObjectStore.prototype.put = put; }
  assert.equal((await repositorio().cargarOInicializar(crear)).revision, revisionCosta);
  assert(mensajeAlmacenamiento(new DOMException('cuota', 'QuotaExceededError')).includes('siguen en memoria'));
  await repositorio().guardar(persistidaCosta.datos, revisionCosta); // Reintento tras liberar espacio.
  await assert.rejects(crearAlmacenIndexedDB('no', () => { throw new Error('bloqueado'); }).cargarOInicializar(crear), /no está disponible/);

  const version1 = codificar(crearEstadoDemo()); delete version1.modulos.revisiones;
  await escribirSobre('migracion', { esquema: 1, revision: 'v1', datos: version1 });
  const migrada = await repositorio('migracion').cargarOInicializar(() => { throw new Error('No sembrar al migrar'); });
  assert.deepEqual(migrada.datos.modulos.revisiones, []);
  assert(migrada.datos.modulos.registros.some(r => r.archivos.length));
  await escribirSobre('futuro', { esquema: 99, revision: 'futura', datos: version1 });
  await assert.rejects(repositorio('futuro').cargarOInicializar(crear), /Versión local no compatible/);
  await escribirSobre('corrupto', { esquema: 2, revision: 'rota', datos: {} });
  await assert.rejects(repositorio('corrupto').cargarOInicializar(crear), /incompatibles o incompletos/);
  const insegura = crearEstadoDemo(); insegura.modulos.configuraciones.demo = { password: 'ficticia' };
  await assert.rejects(repositorio('secretos').cargarOInicializar(() => insegura), /contraseñas, credenciales ni tokens/);
  const cruzada = crearEstadoDemo(); cruzada.estructura.procesos[0].sedeId = 'sede-costa';
  await assert.rejects(repositorio('cruzada').cargarOInicializar(() => cruzada), /incompatibles o incompletos/);
  const vacia = crearEstadoDemo(); vacia.modulos.registros = [];
  await repositorio('vacio').cargarOInicializar(() => vacia);
  assert.equal((await repositorio('vacio').cargarOInicializar(crear)).datos.modulos.registros.length, 0, 'Vacío no significa sin inicializar');
  const antesReset = await repositorio().cargarOInicializar(crear);
  const revisionReset = await repositorio().restablecer(antesReset.datos.estructura.empresaActual, antesReset.revision);
  assert.notEqual(revisionReset.revision, antesReset.revision);
  const inicial = await repositorio().cargarOInicializar(crear);
  assert.equal(inicial.datos.estructura.empresaActual, antesReset.datos.estructura.empresaActual);
  assert.equal(inicial.datos.modulos.registros.filter(r => r.clave === 'gosst-proyectos/proyectos').length, 3);
  await assert.rejects(repositorio().guardar(antesReset.datos, antesReset.revision), ConflictoDemo);
  // Alcance por empresa, preservación de estructura y archivos de terceros.
  const porEmpresa = repositorio('por-empresa');
  let base = await porEmpresa.cargarOInicializar(crearEstadoDemo);
  const extra = { ...base.datos.modulos.registros[0], id: 'costa-extra', empresaId: 'costa', valores: {},
    archivos: [new File(['contenido costa'], 'costa.txt')], versiones: [], historial: [] };
  base.datos.modulos.registros.push(extra);
  base.datos.modulos.configuraciones = { 'costa:demo': { valor: 'conservar' }, 'norte:demo': { valor: 'reiniciar' }, global: { valor: 'compartido' } };
  base.datos.modulos.revisiones.push({ id: 'revision-costa', empresaId: 'costa', usuarioId: 'demo', revisorId: 'demo', fecha: '2026-12-04', nota: 'conservar' });
  base.revision = await porEmpresa.guardar(base.datos, base.revision);
  const estructuraAntes = base.datos.estructura;
  let reset = await porEmpresa.restablecer('norte', base.revision);
  assert.deepEqual(reset.datos.estructura, estructuraAntes);
  assert.deepEqual(reset.datos.modulos.configuraciones, { 'costa:demo': { valor: 'conservar' }, global: { valor: 'compartido' } });
  assert.equal(reset.datos.modulos.revisiones[0].id, 'revision-costa');
  const registroCosta = reset.datos.modulos.registros.find(r => r.id === 'costa-extra');
  assert.equal(await registroCosta.archivos[0].text(), 'contenido costa');
  await assert.rejects(porEmpresa.restablecer('norte', base.revision), ConflictoDemo);
  await assert.rejects(porEmpresa.restablecer('costa', reset.revision), /empresa activa/);
  const ids = reset.datos.modulos.registros.map(r => r.id).sort();
  reset = await porEmpresa.restablecer('norte', reset.revision);
  assert.deepEqual(reset.datos.modulos.registros.map(r => r.id).sort(), ids);
  assert.equal(new Set(ids).size, ids.length);
  let abierta = await repositorio('por-empresa').cargarOInicializar(() => { throw Error('No resembrar'); });
  assert.equal(await abierta.datos.modulos.registros.find(r => r.id === 'costa-extra').archivos[0].text(), 'contenido costa');
  // Una empresa creada por el usuario conserva identidad y administrador, sin heredar Norte.
  const nueva = { ...abierta.datos.estructura.empresas[0], id: 'nueva', nombreComercial: 'Empresa creada', perfil: { demo: 'conservar' } };
  abierta.datos.estructura.empresas.push(nueva);
  abierta.datos.estructura.usuarios.push({ ...abierta.datos.estructura.usuarios[0], id: 'admin-nueva', empresaId: 'nueva', puestoId: '' });
  abierta.datos.estructura.empresaActual = 'nueva'; abierta.datos.estructura.usuarioActual = 'admin-nueva';
  abierta.datos.modulos.registros.push({ ...extra, id: 'nueva-extra', empresaId: 'nueva' });
  abierta.datos.modulos.configuraciones['nueva:demo'] = { dato: 'borrar' };
  abierta.revision = await porEmpresa.guardar(abierta.datos, abierta.revision);
  const otrasAntes = abierta.datos.modulos.registros.filter(r => r.empresaId !== 'nueva').map(r => r.id);
  reset = await porEmpresa.restablecer('nueva', abierta.revision);
  assert.deepEqual(reset.datos.estructura.empresas.find(e => e.id === 'nueva'), nueva);
  assert.equal(reset.datos.estructura.usuarioActual, 'admin-nueva');
  assert(!reset.datos.modulos.registros.some(r => r.empresaId === 'nueva'));
  assert.deepEqual(reset.datos.modulos.registros.map(r => r.id), otrasAntes);
  assert(!reset.datos.modulos.configuraciones['nueva:demo']);
  // Referencia opaca compartida: bloqueo conservador, sin borrar.
  reset.datos.modulos.registros.push({ ...extra, id: 'nueva-vinculada', empresaId: 'nueva' });
  reset.datos.modulos.configuraciones.global = { referencia: 'nueva-vinculada' };
  reset.revision = await porEmpresa.guardar(reset.datos, reset.revision);
  await assert.rejects(porEmpresa.restablecer('nueva', reset.revision), /referencias conservadas/);
  assert.equal((await porEmpresa.cargarOInicializar(crearEstadoDemo)).revision, reset.revision);
  // Estructura válida pero sin una persona usada por la semilla: bloqueo atómico.
  const sinPersona = crearEstadoDemo();
  sinPersona.modulos.registros = [];
  sinPersona.estructura.usuarios = sinPersona.estructura.usuarios.filter(u => u.id === sinPersona.estructura.usuarioActual || u.empresaId !== 'norte');
  const incompatible = repositorio('sin-persona');
  const previa = await incompatible.cargarOInicializar(() => sinPersona);
  await assert.rejects(incompatible.restablecer('norte', previa.revision), /no son compatibles/);
  assert.equal((await incompatible.cargarOInicializar(crearEstadoDemo)).revision, previa.revision);
  // Cuota durante reset: rollback y preservación de la revisión anterior.
  reset.datos.modulos.configuraciones.global = { valor: 'compartido' };
  reset.revision = await porEmpresa.guardar(reset.datos, reset.revision);
  const originalPut = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function () { throw new DOMException('cuota', 'QuotaExceededError'); };
  try {
    await assert.rejects(porEmpresa.restablecer('nueva', reset.revision), { name: 'QuotaExceededError' });
  } finally { IDBObjectStore.prototype.put = originalPut; }
  assert.equal((await porEmpresa.cargarOInicializar(crearEstadoDemo)).revision, reset.revision);
  // Dos restablecimientos con la misma revisión: solo uno puede confirmar.
  const simultaneos = await Promise.allSettled([
    porEmpresa.restablecer('nueva', reset.revision),
    repositorio('por-empresa').restablecer('nueva', reset.revision),
  ]);
  assert.equal(simultaneos.filter(r => r.status === 'fulfilled').length, 1);
  assert(simultaneos.some(r => r.status === 'rejected' && r.reason instanceof ConflictoDemo));
  console.log('OK: inicialización única, reapertura de conexiones/contextos, CRUD, archivo, Files y versiones, relaciones, empresas, migración, conflicto, cuota/rollback/reintento, datos incompatibles, secretos y restablecimiento atómico.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
