const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
require.extensions['.ts'] = (mod, archivo) => mod._compile(ts.transpileModule(fs.readFileSync(archivo, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText.replace(/require\("@\/([^\"]+)"\)/g, (_, ruta) => `require(${JSON.stringify(path.resolve(__dirname, '..', ruta))})`), archivo);
const { crearContratistasDemo } = require('../datos-demo/contratistas.ts');
const { usuariosDemo } = require('../datos-demo/usuarios.ts');
const { puestosDemo } = require('../datos-demo/organizacion.ts');
const { analizar } = require('../modulos/indicadores-contratistas.ts');
const { validarDocumentoTrabajador, catalogoTrabajadores } = require('../modulos/trabajadores-contratistas.ts');
const { finVigencia, estadoVigencia } = require('../modulos/vigencia-documental.ts');
const { agruparComunicados } = require('../modulos/comunicacion-contratistas.ts');
const { resumenEquipo } = require('../modulos/equipos-contratistas.ts');

function comprobarContexto() {
  const archivo = path.resolve(__dirname, '../contexto/modulos-demo.tsx');
  const js = ts.transpileModule(fs.readFileSync(archivo, 'utf8'), { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
  } }).outputText;
  const estados = [];
  let cursor = 0;
  const demo = { empresaActual: 'norte', usuarioActual: 'admin-norte', usuarios: usuariosDemo, puestos: puestosDemo, sedes: [], procesos: [] };
  const react = {
    createContext: () => ({ Provider: 'provider' }), useContext: () => null, useCallback: fn => fn,
    useState: inicial => {
      const i = cursor++;
      if (!(i in estados)) estados[i] = inicial;
      return [estados[i], cambio => { estados[i] = typeof cambio === 'function' ? cambio(estados[i]) : cambio; }];
    },
  };
  const exports = {};
  const resolver = nombre => nombre === 'react' ? react : nombre === 'react/jsx-runtime' ? { jsx: (_, props) => ({ props }) }
    : nombre === './demostracion' ? { useDemo: () => demo }
    : require(nombre.startsWith('@/') ? path.resolve(__dirname, '..', nombre.slice(2)) : nombre.startsWith('.') ? path.resolve(path.dirname(archivo), nombre) : nombre);
  new Function('exports', 'require', js)(exports, resolver);
  const render = () => { cursor = 0; return exports.ProveedorModulosDemo({ children: null }).props.value; };
  assert(!render().registros.some(r => r.clave.startsWith('gosst-')), 'Prerender sin reloj ni archivos de la semilla');
  render().restaurarPersistencia({ registros: crearContratistasDemo(), revisiones: [], configuraciones: {} });
  let ctx = render();
  const proyecto = ctx.registros.find(r => r.clave === 'gosst-proyectos/proyectos');
  assert.equal(ctx.registros.filter(r => r.clave === proyecto.clave).length, 3);
  assert.equal(ctx.guardar(proyecto.clave, { ...proyecto, nombre: 'Edición temporal' }).error, undefined);
  ctx = render();
  assert.equal(ctx.registros.find(r => r.id === proyecto.id).nombre, 'Edición temporal', 'Conserva edición al renderizar');
  demo.empresaActual = 'costa'; demo.usuarioActual = 'admin-costa';
  ctx = render();
  assert(ctx.guardar(proyecto.clave, { ...proyecto, nombre: 'Cambio externo' }).error, 'Impide editar desde Costa');
  demo.empresaActual = 'norte'; demo.usuarioActual = 'admin-norte';
  assert.equal(render().registros.filter(r => r.clave === proyecto.clave).length, 3, 'Cambio de empresa no duplica semilla');
  assert(render().eliminar(proyecto.id), 'Dependencias de semilla protegen eliminación');
}

async function main() {
  comprobarContexto();
  for (const hoy of ['2026-12-04', '2027-01-01', '2028-02-29', '2028-03-31']) {
    const fecha = new Date(hoy + 'T12:00:00Z');
    const datos = crearContratistasDemo(fecha);
    const lista = clave => datos.filter(r => r.clave === 'gosst-' + clave);
    assert.equal(new Set(datos.map(r => r.id)).size, datos.length);
    assert(datos.every(r => r.empresaId === 'norte'));
    for (const [clave, cantidad] of Object.entries({ 'proyectos/proyectos': 3, 'trabajadores/registro': 10, 'conductores/registro': 3, 'vehiculos/registro': 4, 'equipos/inicio': 4, 'comunicacion/inicio': 5 })) assert.equal(lista(clave).length, cantidad);
    assert.equal(catalogoTrabajadores(datos, usuariosDemo, 'norte').length, 10, 'Personas vinculadas sin duplicarlas');
    for (const r of datos) {
      for (const [campo, clave] of Object.entries({ proyecto: 'proyectos/proyectos', trabajadores: 'trabajadores/registro', trabajador: 'trabajadores/registro', conductor: 'conductores/registro', vehiculo: 'vehiculos/registro', equipo: 'equipos/inicio' })) {
        for (const id of (r.valores[campo] || '').split('|').filter(Boolean)) assert(lista(clave).some(ref => ref.id === id), `${r.id}: referencia ${campo}`);
      }
      if (r.clave === 'gosst-trabajadores/registro') {
        assert(puestosDemo.some(p => p.id === r.valores.puesto && p.empresaId === r.empresaId));
        if (r.valores.persona) assert(usuariosDemo.some(u => u.id === r.valores.persona && u.empresaId === r.empresaId));
        assert(!r.valores.proyectos, 'Asignaciones solo en proyecto');
      }
      if (r.archivos.length) {
        assert(r.valores.observaciones.includes('FICTICIO'));
        assert.equal(Boolean(r.valores.fechaEvaluacion), r.estado !== 'Pendiente de evaluación');
        if (r.valores.inicioVigencia) {
          assert.equal(r.valores.finVigencia, finVigencia(r.valores.inicioVigencia, Number(r.valores.meses)));
          assert.notEqual(estadoVigencia(r.valores.inicioVigencia, r.valores.finVigencia, hoy), 'Fechas inválidas');
        }
        if (r.clave.startsWith('gosst-trabajadores/')) assert.equal(validarDocumentoTrabajador(r.clave.split('/')[1], r.valores, r.archivos), undefined);
        if (r.clave === 'gosst-proyectos/iperc') assert.equal(r.archivos.length, 2);
        if (r.clave.endsWith('/sctr') || r.clave.endsWith('/poliza-todo-riesgo')) assert.equal(r.archivos.length, 2);
        for (const archivo of r.archivos) assert((await archivo.text()).includes('EJEMPLO FICTICIO'));
      }
    }
    assert.equal(lista('proyectos/proyectos')[2].valores.trabajadores, '');
    assert(!datos.some(r => r.valores.proyecto === lista('proyectos/proyectos')[2].id));
    const informe = analizar(datos, usuariosDemo, 'norte', 'Norte', hoy, 14, () => true);
    for (let grupo = 0; grupo < 4; grupo++) assert(informe.documentos.some(d => d.registro && d.categorias.includes(grupo)), `Grupo ${grupo} con ejemplos`);
    assert(informe.documentos.some(d => d.estado === 'Aprobado' && d.vigencia === 'Vencida' && !d.cumple));
    assert(informe.documentos.some(d => d.estado === 'Pendiente de evaluación' && d.vigencia === 'Vigente' && !d.cumple));
    assert.equal(analizar(datos, usuariosDemo, 'costa', 'Costa', hoy, 14, () => true).documentos.filter(d => d.registro).length, 0);
    assert.equal(analizar(datos, usuariosDemo, 'norte', 'Norte', hoy, 14, () => false).documentos.length, 0);
    assert(resumenEquipo(lista('equipos/inicio')[0], datos, hoy)[0].startsWith('No habilitado'));
    assert(agruparComunicados(datos, 'norte').respuestas.every(g => g.registros.length === 1));
    assert.equal(agruparComunicados(datos, 'costa').informativos.length, 0);
    const reinicio = crearContratistasDemo(fecha);
    datos[0].nombre = 'Modificado';
    assert.notEqual(reinicio[0].nombre, datos[0].nombre);
    assert.notEqual(reinicio.find(r => r.archivos.length).archivos[0], datos.find(r => r.archivos.length).archivos[0]);
  }
  console.log('OK: cantidades, relaciones, Personas, empresa, permisos de informes, documentos y archivos ficticios, fechas relativas/bisiestos, indicadores, vacíos y reconstrucción independiente.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
