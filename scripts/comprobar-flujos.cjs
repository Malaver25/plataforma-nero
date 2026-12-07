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
  usuarios: ['autor', 'revisor', 'aprobador'].map(id => ({ id, nombre: id, empresaId: 'norte', rol: 'Administrador' })),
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
const tipoPlan = crear('personas/tipos-planes', {}, 'Activo', 'Tipo de prueba');
const planDocumental = crear('personas/planes-documentales', { tipo: tipoPlan.nombre, tipoCatalogo: tipoPlan.id, caracteristicas: 'Detalle del plan' }, 'Pendiente', 'Plan de gestión');
assert.equal(planDocumental.valores.tipo, tipoPlan.nombre);
assert.equal(actualizar(tipoPlan, { nombre: 'Tipo editado' }).error, undefined);
assert.equal(actualizar(planDocumental, { nombre: 'Plan editado' }).error, undefined);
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

// Pendientes de Personas: catálogos sin categorías prefijadas y compatibilidad histórica.
assert.ok(ctx.guardar('personas/planes-documentales', { nombre: 'Sin tipo', estado: 'Pendiente', valores: {}, archivos: [] }).error);
assert.ok(ctx.guardar('personas/planes-documentales', { nombre: 'Texto inventado', estado: 'Pendiente', valores: { tipo: 'Libre' }, archivos: [] }).error);
assert.ok(ctx.guardar('personas/tipos-planes', { nombre: 'Tipo editado', estado: 'Activo', valores: {}, archivos: [] }).error, 'No duplica el catálogo');
const almacen = estados.find(a => Array.isArray(a) && a.some(r => r.clave === 'personas/planes-documentales'));
almacen.push({ ...planDocumental, id: 'plan-historico', valores: { tipo: 'Texto histórico anterior', caracteristicas: 'Se conserva' } }); render();
assert.equal(actualizar(ctx.registros.find(r => r.id === 'plan-historico'), { nombre: 'Plan antiguo editado' }).error, undefined);
assert.equal(ctx.registros.find(r => r.id === 'plan-historico').valores.tipo, 'Texto histórico anterior');
ctx.archivar(tipoPlan.id); render();
assert.ok(ctx.guardar('personas/planes-documentales', { nombre: 'Nuevo con desactivado', estado: 'Pendiente', valores: { tipo: 'Tipo editado', tipoCatalogo: tipoPlan.id }, archivos: [] }).error);
assert.equal(actualizar(ctx.registros.find(r => r.id === planDocumental.id), { nombre: 'Conserva tipo inactivo' }).error, undefined);
ctx.archivar(tipoPlan.id); render();
const tipoDoc = crear('personas/tipos-personal', {}, 'Activo', 'Tipo propio');
const clasificacion = crear('personas/clasificaciones-personal', {}, 'Activo', 'Clase propia');
const documentoCatalogado = crear('personas/documentacion', { persona: 'autor|revisor', tipo: tipoDoc.nombre, tipoCatalogo: tipoDoc.id, clasificacionDocumento: clasificacion.nombre, clasificacionDocumentoCatalogo: clasificacion.id, fechaFin: '2099-01-01' }, 'Pendiente', 'Documento filtrable');
const { coincideDocumento, fechaAltaDocumento, etiquetaCatalogo } = cargar(path.join(raiz, 'modulos/personas-pendientes.ts'));
const filtros = { busqueda: '', tipo: '', clasificacion: '', fechaDesde: '', fechaHasta: '' };
const hoyAlta = fechaAltaDocumento(documentoCatalogado);
for (const parcial of [{ tipo: tipoDoc.nombre }, { clasificacion: clasificacion.nombre }, { busqueda: 'filtrable' }, { fechaDesde: hoyAlta }, { fechaHasta: hoyAlta }, { tipo: tipoDoc.nombre, clasificacion: clasificacion.nombre, fechaDesde: hoyAlta, fechaHasta: hoyAlta, busqueda: 'filtrable' }]) assert(coincideDocumento(documentoCatalogado, { ...filtros, ...parcial }, ctx.registros));
assert(!coincideDocumento(documentoCatalogado, { ...filtros, fechaDesde: '2099-01-01' }, ctx.registros), 'Usa alta y no vencimiento');
assert(!coincideDocumento(documentoCatalogado, { ...filtros, tipo: 'Otro' }, ctx.registros));
assert.equal(fechaAltaDocumento({ ...documentoCatalogado, historial: [] }), '', 'No inventa fechas antiguas');
assert(coincideDocumento({ ...documentoCatalogado, historial: [] }, filtros, ctx.registros));
assert.equal(actualizar(tipoDoc, { nombre: 'Tipo renombrado' }).error, undefined);
assert.equal(etiquetaCatalogo(documentoCatalogado, 'tipo', ctx.registros), 'Tipo renombrado');
demo.puestos = [{ id: 'puesto-norte', nombre: 'Puesto Norte', empresaId: 'norte' }, { id: 'puesto-otra', nombre: 'Puesto ajeno', empresaId: 'otra' }]; render();
for (const [seccion, valores] of [
  ['documentos-solicitar', { puestos: 'puesto-norte', instrucciones: 'Solicitar documento' }],
  ['documentos-facilitar', { puestos: 'puesto-norte', contenido: 'Manual interno' }],
  ['diligencias', { puestos: 'puesto-norte', pasos: 'Primero\nSegundo' }],
  ['campos-alta', { formato: 'Texto', obligatorio: 'si' }],
]) {
  const registro = crear('personas/' + seccion, valores, 'Activo', seccion);
  assert.equal(actualizar(registro, { nombre: seccion + ' editado' }).error, undefined);
  ctx.archivar(registro.id); render(); assert(ctx.registros.find(r => r.id === registro.id).archivado);
  ctx.archivar(registro.id); render(); assert(!ctx.registros.find(r => r.id === registro.id).archivado);
}
assert.ok(ctx.guardar('personas/documentos-solicitar', { nombre: 'Ajeno', estado: 'Activo', valores: { puestos: 'puesto-otra' }, archivos: [] }).error);
const cuestionarioPuesto = crear('personas/cuestionarios-puestos', { puestos: 'puesto-norte' }, 'Activo', 'Cuestionario interno');
const preguntaPuesto = crear('personas/preguntas-puestos', { cuestionario: cuestionarioPuesto.id, respuesta: 'Texto', obligatoria: 'si' }, 'Activo', 'Pregunta interna');
assert.equal(actualizar(preguntaPuesto, { nombre: 'Pregunta revisada' }).error, undefined);
ctx.archivar(preguntaPuesto.id); render(); assert(ctx.registros.find(r => r.id === preguntaPuesto.id).archivado);
for (const ajustes of [{ cartaModelo: 'Estimada persona...' }, { contactoNombre: 'Contacto', contactoCorreo: 'contacto@example.com' }, { alertaAlta: 'si', alertaTexto: 'Alta local' }]) {
  assert.equal(ctx.configurar(claveConfiguracionPuestos, { ...ctx.configuraciones['norte:' + claveConfiguracionPuestos], ...ajustes }), undefined); render();
  for (const [key, value] of Object.entries(ajustes)) assert.equal(ctx.configuraciones['norte:' + claveConfiguracionPuestos][key], value);
}
const formacion = crear('personas/formacion', { tipoAccion: 'Nueva acción formativa', destinatario: 'Equipo', actividades: 'Práctica', formadores: 'Formador propio', sedes: 'sede-a', lugar: 'Histórico', eficacia: 'Eficaz', contratada: 'si' }, 'Planificada', 'Formación local');
assert.equal(actualizar(formacion, { valores: { ...formacion.valores, tipoAccion: 'Actualización de formación (propuesta AYTANA)' } }).error, undefined);
assert.equal(ctx.registros.find(r => r.id === formacion.id).valores.lugar, 'Histórico');
assert(!buscarSeccion('personas/formacion').campos.some(c => ['lugar', 'eficacia'].includes(c.id)));
crear('personas/asistencias', { formacion: formacion.id, persona: 'autor', asistencia: 'Asistió' }, 'Completado', 'Asistencia vinculada');
const curso = crear('personas/cursos', { duracion: '3', contenido: 'Lección' }, 'Disponible', 'Curso');
const matricula = crear('personas/matriculas', { curso: curso.id, persona: 'autor', avance: '0' }, 'En curso', 'Matrícula');
assert.equal(actualizar(matricula, { estado: 'Completado', valores: { ...matricula.valores, avance: '100' } }).error, undefined);
for (const seccion of ['consultas-locales', 'monitorizaciones-locales']) {
  const consulta = crear('personas/' + seccion, { tipo: 'Revisión interna', personas: 'autor|revisor', fecha: hoyAlta, resultado: 'Sin revisar', frecuencia: 'Semanal' }, 'Activa', seccion);
  assert.equal(actualizar(consulta, { valores: { ...consulta.valores, resultado: 'Requiere revisión' } }).error, undefined);
  assert.equal(ctx.registros.find(r => r.id === consulta.id).versiones.length, 1);
}
assert.equal(ctx.registrarRevision('autor', 'Permisos consultados; sin alteración'), undefined); render();
assert.equal(ctx.revisiones.length, 1); assert.equal(ctx.revisiones[0].usuarioId, 'autor');
assert.ok(ctx.registrarRevision('externo', 'Cruce no permitido'));
assert.ok(ctx.registrarRevision('autor', ''));
console.log('OK: catálogos y desactivación, planes históricos, filtros individuales/combinados por alta, diez paneles, formación/asistencias, cursos/progreso, Analytics y revisiones locales.');
demo.empresaActual = 'otra'; render();
assert.equal(nivelesRiesgoPuesto(ctx.configuraciones['otra:' + claveConfiguracionPuestos]), 3);
assert.equal(ctx.configurar(claveConfiguracionPuestos, { nivelesRiesgo: '3', revision: 'no' }), undefined); render();
assert.equal(nivelesRiesgoPuesto(ctx.configuraciones['norte:' + claveConfiguracionPuestos]), 5, 'No mezcla las escalas de empresas');
assert.equal(ctx.configuraciones['norte:' + claveConfiguracionPuestos].revision, 'si');
console.log('OK: escalas de puestos 3/5, compatibilidad, preferencias y configuración independiente por empresa.');
assert.equal(ctx.registros.length, 0, 'La vista de otra empresa no recibe registros de Norte');
assert.equal(ctx.revisiones.length, 0, 'No mezcla revisiones');
assert.equal(ctx.configuraciones['otra:' + claveConfiguracionPuestos].cartaModelo, undefined);
assert.ok(ctx.guardar('personas/planes-documentales', { nombre: 'Tipo cruzado', estado: 'Pendiente', valores: { tipo: 'Tipo editado', tipoCatalogo: tipoPlan.id }, archivos: [] }).error);
assert.ok(ctx.guardar('personas/preguntas-puestos', { nombre: 'Pregunta cruzada', estado: 'Activo', valores: { cuestionario: cuestionarioPuesto.id, respuesta: 'Texto' }, archivos: [] }).error);
assert.ok(ctx.guardar(doc.clave, { ...doc, nombre: 'Intento entre empresas' }).error);
assert.ok(ctx.guardar(multiplePersonal.clave, { ...multiplePersonal, valores: { persona: 'externo' } }).error, 'No permite editar documentos de otra empresa');
assert.ok(ctx.actuar(doc.id, 'En revisión', 'Intento', 'autor'));
console.log('OK: recurrencias, periodos, riesgos, cierre, jerarquía, revisión, versiones, stock, plantillas y separación de empresas en demo.');

// Acciones de tabla: eliminación real, referencias archivadas/versiones y ámbito.
demo.empresaActual = 'norte'; demo.usuarioActual = 'autor'; demo.usuarios.find(u => u.id === 'autor').rol = 'Administrador'; render();
assert.ok(ctx.eliminar(tipoPlan.id), 'Protege tipos con planes vinculados');
assert.ok(ctx.eliminar(curso.id), 'Protege cursos con matrículas');
ctx.archivar(matricula.id); render();
assert.ok(ctx.eliminar(curso.id), 'Las matrículas archivadas siguen siendo dependencias');
assert.ok(ctx.eliminar(producto.id), 'Protege inventario con movimientos');
const movimiento = ctx.registros.find(r => r.clave === 'infinity/movimientos');
assert.ok(ctx.eliminar(movimiento.id), 'Los movimientos son inmutables');
const borrable = crear('personas/tipos-personal', {}, 'Activo', 'Temporal sin dependencias');
demo.usuarios.find(u => u.id === 'autor').rol = 'Consulta'; render();
assert.ok(ctx.eliminar(borrable.id), 'Consulta no elimina');
demo.usuarios.find(u => u.id === 'autor').rol = 'Administrador'; demo.empresaActual = 'otra'; render();
assert.ok(ctx.eliminar(borrable.id), 'No elimina entre empresas');
demo.empresaActual = 'norte'; render();
assert.equal(ctx.eliminar(borrable.id), undefined); render();
assert(!ctx.registros.some(r => r.id === borrable.id), 'Actualiza el almacén y la tabla');
assert.ok(ctx.eliminar(borrable.id), 'Rechaza eliminaciones repetidas');
console.log('OK: eliminación, permisos demo, dependencias archivadas, inmutabilidad y aislamiento.');

const activoNuevo = crear('organizacion/activos', { sede: 'sede-a', codigo: 'ACT-1', tipo: 'Información', puestoPropietario: 'puesto-norte', responsable: 'autor', descripcion: 'Ubicación', configuracionActivo: 'Configuración' }, 'Activo', 'Activo extendido', [new File(['histórico'], 'archivo-antiguo.txt')]);
assert.equal(actualizar(activoNuevo, { nombre: 'Activo editado' }).error, undefined);
assert.equal(ctx.registros.find(r => r.id === activoNuevo.id).archivos.length, 1);
assert.ok(actualizar(activoNuevo, { valores: { ...activoNuevo.valores, puestoPropietario: 'puesto-otra' } }).error);
console.log('OK: activos, propietario separado del responsable, archivos históricos y aislamiento.');
