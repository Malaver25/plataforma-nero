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
  sedes: [], procesos: [],
};
const react = {
  createContext: () => ({ Provider: 'provider' }),
  useContext: () => null,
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
const reglas = cargar(path.join(raiz, 'modulos/flujos.ts'));
const simple = (valores, datos = {}) => ({ id: 'r', clave: 'objetivos/planificacion', nombre: 'Prueba', estado: 'Planificado', archivado: false, valores, ...datos });
assert.equal(reglas.fechasProgramadas('2024-01-31', '', 'Mensual', '2024-03-31').join(','), '2024-01-31,2024-02-29,2024-03-31');
const objetivo = simple({ fechaInicio: '2026-01-15', frecuencia: 'Mensual' });
const medicion = simple({ origen: 'r', fecha: '2026-01-20' }, { id: 'medicion' });
assert.equal(reglas.medicionesPendientes(objetivo, [medicion], '2026-03-31').join(','), '2026-02-15,2026-03-15');
assert.equal(reglas.medicionesPendientes(objetivo, [simple({ origen: 'r', fecha: '2026-12-31', periodo: '2026-01-15' })], '2026-02-01').length, 1);
assert.equal(reglas.medicionesPendientes(objetivo, [{ ...medicion, archivado: true }], '2026-02-01').length, 1);
assert.equal(reglas.nivelRiesgo(20), 'Muy alto');
assert.equal(reglas.nivelRiesgo(20, 3), 'Alto');
const control = simple({ aplicacion: '5', ejecucion: '5', responsabilidad: '5', prevencion: '5', documentacion: '5', categoriaControl: 'Específico' });
assert.equal(reglas.proteccionControl(control.valores).vulnerabilidad, 0.2);
assert.equal(reglas.riesgoConControl(4, 5, control), 4);
assert.equal(reglas.riesgoConControl(4, 5, simple({ ...control.valores, categoriaControl: 'Genérico' })), 16);
assert.equal(reglas.validarTransicion(simple({}, { clave: 'no-conformidades/registro', estado: 'En proceso' }), 'Cerrada', []).includes('acciones'), true);

const { ProveedorModulosDemo } = cargar(path.join(raiz, 'contexto/modulos-demo.tsx'));
let ctx;
function render() { cursor = 0; ctx = ProveedorModulosDemo({ children: null }).props.value; }
render();
function crear(clave, valores, estado, nombre = 'Prueba', archivos = []) {
  const result = ctx.guardar(clave, { nombre, valores, estado, archivos });
  assert.ok(result.id, result.error);
  render(); return ctx.registros.find(r => r.id === result.id);
}
function actualizar(r, cambios) { const result = ctx.guardar(r.clave, { ...r, ...cambios }); render(); return result; }
const carpeta = crear('documentos/carpetas', {}, 'Disponible');
const subcarpeta = crear('documentos/carpetas', { padre: carpeta.id }, 'Disponible');
assert.ok(actualizar(carpeta, { valores: { padre: subcarpeta.id } }).error, 'Impide ciclos de carpetas');
const doc = crear('documentos/controlados', { version: '1.0', revisor: 'revisor', aprobador: 'aprobador' }, 'Borrador', 'Manual', [new File(['contenido'], 'manual.txt')]);
assert.ok(actualizar(doc, { estado: 'Aprobado' }).error, 'No salta la revisión desde el formulario');
assert.equal(ctx.actuar(doc.id, 'En revisión', 'Enviar', 'autor'), undefined); render();
assert.ok(ctx.actuar(doc.id, 'Pendiente de aprobación', 'Revisado', 'autor'), 'Exige revisor asignado');
assert.equal(ctx.actuar(doc.id, 'Pendiente de aprobación', 'Revisado', 'revisor'), undefined); render();
assert.equal(ctx.actuar(doc.id, 'Aprobado', 'Conforme', 'aprobador'), undefined); render();
assert.ok(actualizar(ctx.registros.find(r => r.id === doc.id), { nombre: 'Cambiar aprobado' }).error);
assert.equal(ctx.nuevaVersion(doc.id), undefined); render();
assert.equal(ctx.registros.find(r => r.id === doc.id).estado, 'Borrador');
assert.equal(ctx.registros.find(r => r.id === doc.id).versiones.at(-1).archivos[0].name, 'manual.txt');
demo.sedes = [{ id: 'sede-a', empresaId: 'norte', nombre: 'Sede A' }, { id: 'sede-b', empresaId: 'norte', nombre: 'Sede B' }]; render();
const departamento = crear('organizacion/departamentos', { sede: 'sede-a' }, 'Activo', 'Departamento principal');
const subdepartamento = crear('organizacion/departamentos', { sede: 'sede-a', padre: departamento.id }, 'Activo', 'Departamento hijo');
assert.ok(actualizar(departamento, { valores: { sede: 'sede-a', padre: subdepartamento.id } }).error, 'Impide ciclos de departamentos');
assert.ok(actualizar(subdepartamento, { valores: { sede: 'sede-b', padre: departamento.id } }).error, 'Impide jerarquías entre sedes');
assert.ok(actualizar(departamento, { valores: { sede: 'sede-b' } }).error, 'Impide dejar hijos en otra sede');
const producto = crear('infinity/inventario', { cantidad: '10' }, 'Activo');
crear('infinity/movimientos', { producto: producto.id, cantidad: '7', tipo: 'Salida', fecha: '2026-11-20' }, 'Registrado');
assert.equal(reglas.stock(producto, ctx.registros), 3);
assert.ok(ctx.guardar('infinity/movimientos', { nombre: 'Exceso', estado: 'Registrado', valores: { producto: producto.id, cantidad: '4', tipo: 'Salida', fecha: '2026-11-20' }, archivos: [] }).error);
const proyecto = crear('proyectos/registro', { fechaInicio: '2026-01-01', fechaFin: '2026-01-31' }, 'Pendiente de inicio');
const hito = crear('proyectos/hitos', { proyecto: proyecto.id, fechaInicio: '2026-01-05' }, 'Pendiente');
crear('proyectos/tareas', { proyecto: proyecto.id, hito: hito.id, fechaInicio: '2026-01-05', avance: '80' }, 'En proceso');
const copia = ctx.clonarProyecto(proyecto.id, 'Copia', '2026-02-01'); assert.ok(copia.id); render();
const hijos = ctx.registros.filter(r => r.valores.proyecto === copia.id);
assert.equal(hijos.length, 2);
assert.equal(hijos.find(r => r.clave === 'proyectos/tareas').valores.hito, hijos.find(r => r.clave === 'proyectos/hitos').id);
assert.equal(hijos.find(r => r.clave === 'proyectos/tareas').valores.avance, '0');
assert.equal(hijos[0].valores.fechaInicio, '2026-02-05');
const { destinatariosDocumento } = cargar(path.join(raiz, 'modulos/documentacion-personas.ts'));
const antiguoPersonal = crear('personas/documentacion', { persona: 'autor', accion: 'Entregar' }, 'Pendiente', 'Documento anterior');
assert.equal(destinatariosDocumento(antiguoPersonal.valores).join('|'), 'autor', 'Lee el formato anterior');
const multiplePersonal = crear('personas/documentacion', { persona: 'revisor|autor|revisor' }, 'Pendiente', 'Documento compartido');
assert.equal(multiplePersonal.valores.persona, 'revisor|autor', 'Guarda todos los destinatarios sin duplicados');
assert(destinatariosDocumento(multiplePersonal.valores).includes('autor'), 'El usuario actual puede ser el segundo destinatario');
assert(!destinatariosDocumento(multiplePersonal.valores).includes('aprobador'), 'No asigna documentos a usuarios ajenos a la selección');
assert.equal(actualizar(antiguoPersonal, { valores: { ...antiguoPersonal.valores, persona: 'autor|aprobador' } }).error, undefined);
const editadoPersonal = ctx.registros.find(r => r.id === antiguoPersonal.id);
assert.equal(editadoPersonal.valores.persona, 'autor|aprobador', 'Conserva el destinatario anterior al editar');
assert.equal(editadoPersonal.versiones.at(-1).valores.persona, 'autor', 'Conserva la versión anterior');
assert.equal(actualizar(editadoPersonal, { valores: { ...editadoPersonal.valores, persona: 'aprobador' } }).error, undefined);
assert.equal(ctx.registros.find(r => r.id === antiguoPersonal.id).valores.persona, 'aprobador', 'Permite quitar destinatarios');
assert.ok(ctx.guardar('personas/documentacion', { nombre: 'Vacío', estado: 'Pendiente', valores: { persona: '' }, archivos: [] }).error);
demo.usuarios.push({ id: 'externo', nombre: 'Otra empresa', empresaId: 'otra' }); render();
for (const persona of ['externo', 'autor|externo']) {
  assert.ok(ctx.guardar('personas/documentacion', { nombre: 'Cruce', estado: 'Pendiente', valores: { persona }, archivos: [] }).error, 'Rechaza destinatarios de otra empresa');
}
const planDocumental = crear('personas/planes-documentales', { tipo: 'Tipo libre de prueba', caracteristicas: 'Detalle del plan' }, 'Pendiente', 'Plan de gestión');
assert.equal(planDocumental.valores.tipo, 'Tipo libre de prueba');
assert.equal(actualizar(planDocumental, { valores: { ...planDocumental.valores, tipo: 'Tipo editado' } }).error, undefined);
assert.equal(ctx.registros.find(r => r.id === planDocumental.id).valores.tipo, 'Tipo editado');
const { buscarSeccion } = cargar(path.join(raiz, 'modulos/catalogo.ts'));
assert(!buscarSeccion('personas/planes-documentales').campos.some(c => ['fechaInicio', 'fechaFin', 'documento'].includes(c.id)), 'No reintroduce campos eliminados del plan');
console.log('OK: destinatarios únicos y múltiples, compatibilidad, edición, versiones, validación por empresa y Tipo de plan documental.');

const { claveConfiguracionPuestos, nivelesRiesgoPuesto, escalasRiesgoPuesto } = cargar(path.join(raiz, 'modulos/configuracion-puestos.ts'));
assert.equal(nivelesRiesgoPuesto(), 3);
assert.equal(nivelesRiesgoPuesto({ riesgoPuesto: 'Bajo, Medio, Alto' }), 3);
assert.equal(nivelesRiesgoPuesto({ riesgoPuesto: 'Sin clasificación' }), 3);
const preferenciasPuestos = { riesgoPuesto: 'Sin clasificación', revision: 'si', documentacion: 'si' };
assert.equal(ctx.configurar(claveConfiguracionPuestos, preferenciasPuestos), undefined); render();
for (const niveles of ['3', '5']) {
  assert.equal(ctx.configurar(claveConfiguracionPuestos, { ...preferenciasPuestos, nivelesRiesgo: niveles }), undefined); render();
  const guardados = ctx.configuraciones['norte:' + claveConfiguracionPuestos];
  assert.equal(nivelesRiesgoPuesto(guardados), Number(niveles));
  assert.equal(guardados.riesgoPuesto, niveles === '5' ? escalasRiesgoPuesto[5].join(', ') : 'Bajo, Medio, Alto');
  assert.equal(guardados.revision, 'si'); assert.equal(guardados.documentacion, 'si');
}
assert.ok(ctx.configurar(claveConfiguracionPuestos, { nivelesRiesgo: '4' }), 'Rechaza escalas distintas de 3 y 5');
demo.empresaActual = 'otra'; render();
assert.equal(nivelesRiesgoPuesto(ctx.configuraciones['otra:' + claveConfiguracionPuestos]), 3);
assert.equal(ctx.configurar(claveConfiguracionPuestos, { nivelesRiesgo: '3', revision: 'no' }), undefined); render();
assert.equal(nivelesRiesgoPuesto(ctx.configuraciones['norte:' + claveConfiguracionPuestos]), 5, 'No mezcla las escalas de empresas');
assert.equal(ctx.configuraciones['norte:' + claveConfiguracionPuestos].revision, 'si');
console.log('OK: escalas de puestos 3/5, compatibilidad, preferencias y configuración independiente por empresa.');
assert.equal(ctx.registros.length, 0, 'La vista de otra empresa no recibe registros de Norte');
assert.ok(ctx.guardar(doc.clave, { ...doc, nombre: 'Intento entre empresas' }).error);
assert.ok(ctx.guardar(multiplePersonal.clave, { ...multiplePersonal, valores: { persona: 'externo' } }).error, 'No permite editar documentos de otra empresa');
assert.ok(ctx.actuar(doc.id, 'En revisión', 'Intento', 'autor'));
console.log('OK: recurrencias, periodos, riesgos, cierre, jerarquía, revisión, versiones, stock, plantillas y separación de empresas en demo.');
