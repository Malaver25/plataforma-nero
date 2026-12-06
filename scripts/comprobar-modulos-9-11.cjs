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
let modoUI = false; let uiCursor = 0; let uiEstados = []; let contextoUI;
let demo = { empresaActual: 'norte', usuarioActual: 'admin-norte', usuarios: [], sedes: [], procesos: [], puestos: [] };
const react = {
  createContext: () => ({ Provider: 'provider' }),
  useContext: () => null, useCallback: fn => fn,
  useSyncExternalStore: (suscribir, leer) => { suscribir(() => {}); return leer(); },
  useState: inicial => { const almacen = modoUI ? uiEstados : estados; const i = modoUI ? uiCursor++ : cursor++; if (!(i in almacen)) almacen[i] = typeof inicial === 'function' ? inicial() : inicial; return [almacen[i], valor => { almacen[i] = typeof valor === 'function' ? valor(almacen[i]) : valor; }]; },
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
    if (nombre === 'react/jsx-runtime') return { jsx: (tipo, props) => ({ tipo, props }), jsxs: (tipo, props) => ({ tipo, props }) };
    if (nombre === 'next/link') return 'Link';
    if (nombre === '@/contexto/modulos-demo') return { useModulosDemo: () => contextoUI };
    if (nombre === './demostracion' || nombre === '@/contexto/demostracion') return { useDemo: () => demo };
    if (nombre.startsWith('.') || nombre.startsWith('@/')) {
      const base = nombre.startsWith('@/') ? path.join(raiz, nombre.slice(2)) : path.resolve(path.dirname(archivo), nombre);
      return cargar(['.ts', '.tsx'].map(e => base + e).find(fs.existsSync));
    }
    return require(nombre);
  };
  vm.runInNewContext(js, { exports, require: resolver, crypto: globalThis.crypto, File, Blob, structuredClone, Date, console, FormData: class { constructor(datos) { this.datos = datos; } get(k) { return this.datos[k]; } has(k) { return !!this.datos[k]; } } }, { filename: archivo });
  return exports;
}
const { ProveedorModulosDemo } = cargar(path.join(raiz, 'contexto/modulos-demo.tsx'));
const { crearEstadoDemo } = cargar(path.join(raiz, 'datos-demo/estado-inicial.ts'));
const verificado = cargar(path.join(raiz, 'modulos/gestion-verificada.ts'));
const inicial = crearEstadoDemo(); demo = { ...inicial.estructura };
const render = () => { modoUI = false; cursor = 0; return ProveedorModulosDemo({ children: null }).props.value; };
render().restaurarPersistencia(inicial.modulos);
const alta = (clave, nombre, valores, estado, archivos = []) => render().guardar(clave, { nombre, valores, estado, archivos });
const obtener = id => render().registros.find(r => r.id === id);
const tipo = alta('auditorias/tipos', 'Tipo verificado', { descripcion: 'Ficticio' }, 'Activo'); assert(tipo.id);
assert(alta('auditorias/tipos', ' tipo verificado ', {}, 'Activo').error);
assert.equal(render().configurar('auditorias/configuracion', { responsable: 'admin-norte', frecuencia: 'Mensual', alertas: 'si', diasAviso: '7' }), undefined);
const plan = alta('auditorias/planificacion', 'Plan de prueba', { tipo: tipo.id, fechaInicio: '2026-01-15', fechaFin: '2026-03-15', horaInicio: '09:00', horaFin: '10:00', alcance: 'Demo', objetivo: 'Verificar', criterios: 'Demo', competencias: 'Demo' }, 'Programada'); assert(plan.id, plan.error);
assert.equal(obtener(plan.id).valores.responsable, 'admin-norte'); assert.equal(obtener(plan.id).valores.frecuencia, 'Mensual');
assert(alta('auditorias/planificacion', 'Horario malo', { tipo: tipo.id, horaInicio: '25:00' }, 'Programada').error);
assert(alta('auditorias/planificacion', 'Fecha mala', { tipo: tipo.id, fechaInicio: '2026-02-30' }, 'Programada').error);
assert(alta('auditorias/resultados', 'Sin auditoria', { auditoria: 'ajena' }, 'Borrador').error);
assert(render().eliminar(tipo.id));
const resultado = alta('auditorias/resultados', 'Resultado', { auditoria: plan.id, periodo: '2026-01-15', fecha: '2026-01-16', conclusiones: 'Conclusión ficticia' }, 'Aprobado', [new File(['informe ficticio'], 'informe.txt')]); assert(resultado.id, resultado.error);
assert(render().eliminar(plan.id));
const eventos = verificado.programacionAuditorias(render().registros, 2026).filter(e => e.auditoria.id === plan.id);
assert.equal(eventos.length, 3); assert(eventos[0].realizada); assert(!eventos[1].realizada);
assert.equal(verificado.avisoAuditoria('2026-02-15', false, '2026-02-10', { alertas: 'si', diasAviso: '7' }), 'Próxima');
assert.equal(verificado.avisoAuditoria('2026-02-15', false, '2026-02-20', { alertas: 'no' }), 'Programada');
render().archivar(plan.id); assert(obtener(plan.id).archivado); render().archivar(plan.id); assert(!obtener(plan.id).archivado);
const borrador = alta('auditorias/tipos', 'Temporal', {}, 'Activo'); assert.equal(render().guardar('auditorias/tipos', { ...obtener(borrador.id), nombre: 'Editado' }).error, undefined); assert.equal(obtener(borrador.id).nombre, 'Editado'); assert.equal(render().eliminar(borrador.id), undefined); assert(!obtener(borrador.id));
demo.usuarioActual = 'marco'; assert(alta('auditorias/tipos', 'No permitido', {}, 'Activo').error); demo.usuarioActual = 'admin-norte';
demo.empresaActual = 'costa'; assert(!obtener(plan.id)); demo.empresaActual = 'norte';
console.log('OK bloque 9: CRUD, horarios, fechas, referencias, tipos protegidos, calendario derivado, preferencias, permisos y aislamiento.');

const digitales = cargar(path.join(raiz, 'modulos/formulario-digital.ts'));
assert.equal(render().configurar('infinity/configuracion', { validador: 'admin-norte', edicion: 'si', moneda: 'USD' }), undefined);
const diseno = JSON.stringify([{ id: 'importe', titulo: 'Importe', tipo: 'numero', requerida: true, opciones: '', depende: '', respuesta: '' }]);
const proceso = alta('infinity/procesos', 'Proceso probado', { destino: 'Personal interno', diseno, segundoValidador: 'admin-norte', tercerValidador: 'admin-norte' }, 'Preparado'); assert(proceso.id, proceso.error);
assert.equal(obtener(proceso.id).valores.validador, 'admin-norte'); assert.equal(obtener(proceso.id).valores.edicion, 'si');
assert(alta('infinity/procesos', 'Diseño inválido', { diseno: '{mal' }, 'En diseño').error);
assert(!digitales.procesoDisponible({ ...obtener(proceso.id), valores: { destino: 'Clientes' } }, '2026-01-01'));
assert(!digitales.procesoDisponible({ ...obtener(proceso.id), valores: { fechaInicio: '2099-01-01' } }, '2026-01-01'));
const respuesta = JSON.stringify([{ id: 'importe', pregunta: 'Importe', respuesta: '12' }]);
assert(alta('infinity/solicitudes', 'Inválida', { procesoDigital: proceso.id, respuestas: '[]' }, 'Borrador').error);
const solicitud = alta('infinity/solicitudes', 'Solicitud', { procesoDigital: proceso.id, responsable: 'admin-norte', respuestas: respuesta }, 'Borrador'); assert(solicitud.id, solicitud.error);
assert.equal(render().guardar('infinity/solicitudes', { ...obtener(solicitud.id), valores: { ...obtener(solicitud.id).valores, respuestas: respuesta.replace('12', '13') } }).error, undefined);
assert(render().eliminar(proceso.id));
const pack = alta('infinity/packs', 'Pack', { procesos: proceso.id }, 'Borrador'); assert(pack.id);
assert(alta('infinity/packs', 'Repetido', { procesos: proceso.id + '|' + proceso.id }, 'Borrador').error);
assert(alta('infinity/packs', 'Ajeno', { procesos: 'ajeno' }, 'Borrador').error);
for (const etapa of ['Pendiente de validación', 'Segunda validación', 'Tercera validación', 'Aprobada']) {
  assert(render().actuar(solicitud.id, etapa, 'Prueba', 'marco'));
  assert.equal(render().actuar(solicitud.id, etapa, 'Prueba', 'admin-norte'), undefined);
  assert.equal(obtener(solicitud.id).estado, etapa);
}
assert(render().guardar('infinity/solicitudes', { ...obtener(solicitud.id), nombre: 'Editada' }).error);
const categoria = alta('infinity/categorias', 'Categoría comprobada', {}, 'Activa'); assert(categoria.id);
const producto = alta('infinity/inventario', 'Producto', { categoria: categoria.id, cantidad: '5', minimo: '2', precio: '3', unidad: 'unidad' }, 'Activo'); assert(producto.id);
assert(render().eliminar(categoria.id));
const movimiento = alta('infinity/movimientos', 'Salida', { producto: producto.id, tipo: 'Salida', cantidad: '2', fecha: '2026-12-05' }, 'Registrado'); assert(movimiento.id, movimiento.error);
const flujos = cargar(path.join(raiz, 'modulos/flujos.ts'));
assert.equal(flujos.stock(obtener(producto.id), render().registros), 3);
assert(alta('infinity/movimientos', 'Exceso', { producto: producto.id, tipo: 'Salida', cantidad: '4', fecha: '2026-12-05' }, 'Registrado').error);
assert(alta('infinity/movimientos', 'Negativa', { producto: producto.id, tipo: 'Entrada', cantidad: '-1', fecha: '2026-12-05' }, 'Registrado').error);
assert(render().eliminar(movimiento.id)); render().archivar(movimiento.id); assert(!obtener(movimiento.id).archivado);
assert(render().eliminar(producto.id));
console.log('OK bloque 10: diseño, respuestas, preferencias, tres validaciones, actor, packs, categorías y stock derivado.');

assert.equal(render().configurar('denuncias/configuracion', { nombreCanal: 'Canal ficticio', anonimas: 'no', responsable: 'admin-norte', plazo: '5' }), undefined);
assert(alta('denuncias/registro', 'Anónima no permitida', { origen: 'Canal público', anonima: 'si', hechos: 'Ficticio' }, 'Recibida').error);
assert(alta('denuncias/registro', 'Sin contacto', { origen: 'Canal público', anonima: 'no', hechos: 'Ficticio' }, 'Recibida').error);
const caso = alta('denuncias/registro', 'Caso ficticio probado', { origen: 'Canal público', anonima: 'no', hechos: 'Información ficticia', contacto: 'demo@example.invalid', categoria: 'Ética', codigoSeguimiento: 'codigo-ficticio' }, 'Recibida'); assert(caso.id, caso.error);
assert.equal(obtener(caso.id).valores.responsable, 'admin-norte');
const limite = new Date(); limite.setUTCDate(limite.getUTCDate() + 5); assert.equal(obtener(caso.id).valores.fechaFin, limite.toISOString().slice(0,10));
assert(alta('denuncias/investigaciones', 'Ajena', { caso: 'otra-empresa' }, 'Propuesta').error);
const investigacion = alta('denuncias/investigaciones', 'Investigación ficticia', { caso: caso.id, responsable: 'admin-norte', fechaInicio: '2026-12-05', fechaFin: '2026-12-10', descripcion: 'Ficticia' }, 'Propuesta'); assert(investigacion.id, investigacion.error);
assert(render().eliminar(caso.id));
assert.equal(render().guardar('denuncias/investigaciones', { ...obtener(investigacion.id), estado: 'Cerrada', valores: { ...obtener(investigacion.id).valores, conclusiones: 'Conclusión ficticia' } }).error, undefined);
assert.equal(verificado.resumenDenuncias(render().registros, { clave: 'denuncias/investigaciones', estado: 'Cerrada' }).datos.length, 1);
assert(obtener(investigacion.id).historial.length >= 2);
render().archivar(investigacion.id); assert(obtener(investigacion.id).archivado); render().archivar(investigacion.id);
const copiaPersistida = render().persistencia; render().restaurarPersistencia(copiaPersistida); assert.equal(obtener(caso.id).valores.codigoSeguimiento, 'codigo-ficticio'); assert.equal(obtener(producto.id).valores.cantidad, '5');
demo.empresaActual = 'costa'; assert.equal(verificado.resumenDenuncias(render().registros).datos.length, 0); assert(!obtener(solicitud.id)); demo.empresaActual = 'norte';
console.log('OK bloque 11: anonimato, contacto, responsable, plazo, investigaciones, relaciones, estadísticas, historial y recuperación del contexto.');

// Controladores reales de formularios con árbol JSX y FormData simulados; no es prueba visual.
const { CanalDenuncias } = cargar(path.join(raiz, 'componentes/modulos/portales.tsx'));
const { CompletarFormulario } = cargar(path.join(raiz, 'componentes/modulos/formularios-dinamicos.tsx'));
const vista = fn => { contextoUI = render(); modoUI = true; uiCursor = 0; return fn(); };
const nodos = arbol => {
  if (!arbol || typeof arbol !== 'object') return [];
  if (Array.isArray(arbol)) return arbol.flatMap(nodos);
  return [arbol, ...nodos(arbol.props?.children)];
};
uiEstados = [];
let canal = vista(CanalDenuncias);
assert(nodos(canal).some(n => n.tipo === 'input' && n.props.type === 'checkbox' && n.props.disabled && !n.props.checked));
const formularioCanal = nodos(canal).find(n => n.tipo === 'form');
formularioCanal.props.onSubmit({ preventDefault() {}, currentTarget: { asunto: 'Formulario ficticio', categoria: 'Ética', hechos: 'Contenido ficticio', contacto: 'ficticio@example.invalid', reset() {} } });
const enviado = render().registros.find(r => r.nombre === 'Formulario ficticio'); assert(enviado);
assert.equal(enviado.valores.anonima, 'no'); assert(enviado.valores.fechaFin);
assert.equal(render().guardar('denuncias/registro', { ...enviado, valores: { ...enviado.valores, respuestaPublica: 'Respuesta compartida', hechos: 'DETALLE INTERNO PRIVADO' } }).error, undefined);
canal = vista(CanalDenuncias);
nodos(canal).find(n => n.props?.id === 'denuncia-codigo').props.onChange({ target: { value: enviado.valores.codigoSeguimiento } });
canal = vista(CanalDenuncias);
nodos(canal).filter(n => n.tipo === 'form')[1].props.onSubmit({ preventDefault() {} });
canal = vista(CanalDenuncias);
assert(JSON.stringify(canal).includes('Respuesta compartida'));
assert(!JSON.stringify(canal).includes('DETALLE INTERNO PRIVADO'));
uiEstados = [];
let formulario = vista(() => CompletarFormulario({ proceso: true }));
nodos(formulario).find(n => n.props?.id === 'form-origen').props.onChange({ target: { value: proceso.id } });
formulario = vista(() => CompletarFormulario({ proceso: true }));
nodos(formulario).find(n => n.props?.id === 'importe').props.onChange({ target: { value: '20' } });
formulario = vista(() => CompletarFormulario({ proceso: true }));
nodos(formulario).find(n => n.tipo === 'form').props.onSubmit({ preventDefault() {}, currentTarget: { importe: '20' } });
assert(render().registros.some(r => r.valores.procesoDigital === proceso.id && r.valores.respuestas?.includes('"20"')));
console.log('OK formularios: selección, envío y vínculo de respuesta; canal no anónimo, registro y seguimiento sin exponer datos internos (JSX simulado).');
