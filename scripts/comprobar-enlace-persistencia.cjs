// Arnés de hooks: verifica coordinación/confirmación sin atribuirle validación visual.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { IDBFactory } = require('fake-indexeddb');
require.extensions['.ts'] = (mod, archivo) => mod._compile(ts.transpileModule(fs.readFileSync(archivo, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText.replace(/require\("@\/([^\"]+)"\)/g, (_, ruta) => `require(${JSON.stringify(path.resolve(__dirname, '..', ruta))})`), archivo);
const { crearEstadoDemo } = require('../datos-demo/estado-inicial.ts');
const { crearAlmacenIndexedDB, mensajeAlmacenamiento } = require('../almacenamiento/indexeddb-demo.ts');
const almacen = crearAlmacenIndexedDB('enlace', () => fabrica);
const fabrica = new IDBFactory();

async function main() {
  let datos = crearEstadoDemo(), necesitaRender = true, cursor = 0, arbol, errorGuardar = false, resets = 0, espera;
  const hooks = [], efectos = [], eventos = {};
  const wrapper = {
    cargarOInicializar: crear => almacen.cargarOInicializar(crear),
    guardar: async (...args) => { if (espera) await espera; if (errorGuardar) throw new DOMException('Cuota simulada', 'QuotaExceededError'); return almacen.guardar(...args); },
    restablecer: async (...args) => { resets++; return almacen.restablecer(...args); },
  };
  const iguales = (a, b) => !!a && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  const react = {
    useState(inicial) { const i = cursor++; if (!(i in hooks)) hooks[i] = inicial; return [hooks[i], cambio => { const valor = typeof cambio === 'function' ? cambio(hooks[i]) : cambio; if (!Object.is(valor, hooks[i])) { hooks[i] = valor; necesitaRender = true; } }]; },
    useRef(inicial) { const i = cursor++; if (!(i in hooks)) hooks[i] = { current: inicial }; return hooks[i]; },
    useMemo(crear, deps) { const i = cursor++; if (!hooks[i] || !iguales(hooks[i].deps, deps)) hooks[i] = { deps, valor: crear() }; return hooks[i].valor; },
    useEffect(efecto, deps) { const i = cursor++; if (!hooks[i] || !iguales(hooks[i].deps, deps)) { const anterior = hooks[i]; hooks[i] = { deps }; efectos.push(() => { anterior?.limpiar?.(); hooks[i].limpiar = efecto(); }); } },
  };
  const restaurarEstructura = estructura => { datos = { ...datos, estructura }; necesitaRender = true; };
  const restaurarModulos = modulos => { datos = { ...datos, modulos }; necesitaRender = true; };
  const jsx = (tipo, props, key) => typeof tipo === 'function' ? tipo(props) : ({ tipo, props, key });
  let segmento = 'login';
  const mocks = {
    react,
    'next/navigation': { useSelectedLayoutSegment: () => segmento },
    '@/componentes/estructura/comprobando-sesion': { ComprobandoSesion: 'comprobando-sesion' },
    '@/componentes/estructura/skeleton': { Carga: 'carga' },
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'fragment' },
    '@/contexto/demostracion': { useDemo: () => ({ ...datos.estructura, restaurarPersistencia: restaurarEstructura }) },
    '@/contexto/modulos-demo': { useModulosDemo: () => ({ persistencia: datos.modulos, restaurarPersistencia: restaurarModulos }) },
    '@/almacenamiento/indexeddb-demo': { crearAlmacenIndexedDB: () => wrapper, mensajeAlmacenamiento },
    '@/componentes/modulos/acciones-registro': { ModalRegistro: 'modal' },
  };
  const archivo = path.resolve(__dirname, '../componentes/estructura/persistencia-demo.tsx');
  const js = ts.transpileModule(fs.readFileSync(archivo, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  new Function('exports', 'require', 'window', js)(exports,
    nombre => mocks[nombre] || require(path.resolve(__dirname, '..', nombre.slice(2))),
    { addEventListener: (evento, fn) => { eventos[evento] = fn; }, removeEventListener: evento => delete eventos[evento] });
  const render = () => { cursor = 0; necesitaRender = false; arbol = exports.PersistenciaDemo({ children: 'PANTALLAS' }); while (efectos.length) efectos.shift()(); };
  const nodos = valor => !valor || typeof valor !== 'object' ? [] : Array.isArray(valor) ? valor.flatMap(nodos) : [valor, ...nodos(valor.props?.children)];
  const texto = valor => typeof valor === 'string' ? valor : Array.isArray(valor) ? valor.map(texto).join(' ') : valor && typeof valor === 'object' ? texto(valor.props?.children) : '';
  const boton = etiqueta => { const b = nodos(arbol).find(n => n.tipo === 'button' && texto(n) === etiqueta); assert(b, etiqueta); assert(!b.props.disabled, etiqueta + ' disponible'); return b; };
  const hasta = async condicion => {
    for (let i = 0; i < 150; i++) {
      if (necesitaRender) render();
      if (condicion()) return;
      await new Promise(resolve => setImmediate(resolve));
    }
    throw new Error('No se alcanzó el estado esperado: ' + texto(arbol));
  };
  const guardado = () => texto(arbol).includes('Cambios guardados en este navegador.');
  render();
  assert(nodos(arbol).some(n => n.tipo === 'comprobando-sesion'));
  assert(!nodos(arbol).some(n => n.tipo === 'carga'));
  segmento = 'gestion';
  render();
  assert(nodos(arbol).some(n => n.tipo === 'carga'));
  assert(!texto(arbol).includes('PANTALLAS'), 'No expone los datos iniciales antes de recuperar la copia');
  assert(!nodos(arbol).some(n => n.tipo === 'button' && texto(n) === 'Restablecer datos de demostración'), 'Sin lectura válida no ofrece un borrado de recuperación');
  await hasta(() => guardado() && texto(arbol).includes('PANTALLAS'));
  const editar = nombre => { datos = { ...datos, modulos: { ...datos.modulos, registros: datos.modulos.registros.map((r, i) => i ? r : { ...r, nombre }) } }; necesitaRender = true; };
  editar('Edición guardada');
  await hasta(() => guardado() && !necesitaRender && texto(arbol).includes('PANTALLAS'));
  // La cola comienza en una microtarea; verificar el dato durable, no solo el texto.
  await hasta(() => texto(arbol).includes('Guardando…'));
  await hasta(guardado);
  assert.equal((await almacen.cargarOInicializar(crearEstadoDemo)).datos.modulos.registros[0].nombre, 'Edición guardada');
  errorGuardar = true;
  editar('Cambio pendiente');
  await hasta(() => texto(arbol).includes('No hay capacidad suficiente'));
  assert(nodos(arbol).some(n => n.props?.inert === true));
  let avisoSalida = false;
  eventos.beforeunload({ preventDefault: () => { avisoSalida = true; } });
  assert(avisoSalida, 'Advierte de cambios sin guardar');
  assert.equal(datos.modulos.registros[0].nombre, 'Cambio pendiente', 'Retiene los cambios en los contextos');
  assert.equal((await almacen.cargarOInicializar(crearEstadoDemo)).datos.modulos.registros[0].nombre, 'Edición guardada');
  errorGuardar = false;
  boton('Reintentar almacenamiento').props.onClick();
  await hasta(guardado);
  assert.equal((await almacen.cargarOInicializar(crearEstadoDemo)).datos.modulos.registros[0].nombre, 'Cambio pendiente');
  let liberar;
  espera = new Promise(resolve => { liberar = resolve; });
  editar('Cambio rápido A');
  await hasta(() => texto(arbol).includes('Guardando…'));
  editar('Cambio rápido B'); render();
  liberar(); espera = undefined;
  await hasta(guardado);
  assert.equal((await almacen.cargarOInicializar(crearEstadoDemo)).datos.modulos.registros[0].nombre, 'Cambio rápido B');
  boton('Restablecer datos de demostración').props.onClick(); render();
  assert(texto(arbol).includes('empresa activa'));
  boton('Cancelar').props.onClick(); render();
  assert.equal(resets, 0, 'Cancelar no toca IndexedDB');
  boton('Restablecer datos de demostración').props.onClick(); render();
  await boton('Confirmar restablecimiento de la empresa activa').props.onClick();
  await hasta(guardado);
  assert.equal(resets, 1);
  assert.notEqual(datos.modulos.registros[0].nombre, 'Cambio rápido B');
  assert.equal(datos.estructura.empresaActual, 'norte');
  const antesConflicto = datos;
  const otraPestana = await almacen.cargarOInicializar(crearEstadoDemo);
  otraPestana.datos.modulos.configuraciones['costa:prueba'] = { valor: 'otra pestaña' };
  const revisionAjena = await almacen.guardar(otraPestana.datos, otraPestana.revision);
  boton('Restablecer datos de demostración').props.onClick(); render();
  await boton('Confirmar restablecimiento de la empresa activa').props.onClick();
  await hasta(() => texto(arbol).includes('Otra pestaña'));
  assert.equal(datos, antesConflicto, 'El conflicto no sustituye los contextos');
  assert.equal((await almacen.cargarOInicializar(crearEstadoDemo)).revision, revisionAjena, 'No sobrescribe la otra pestaña');
  datos = { ...datos, estructura: { ...datos.estructura, usuarioActual: 'marco' } };
  render();
  assert(!nodos(arbol).some(n => n.tipo === 'button' && texto(n) === 'Restablecer datos de demostración'), 'No ofrece reset al operador');
  console.log('OK: espera de hidratación, guardado automático y ordenado, aviso/error/bloqueo, reintento, beforeunload, cancelación y confirmación del restablecimiento.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
