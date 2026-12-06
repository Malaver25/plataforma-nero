// Regresión focalizada: módulos reales de Excel y ejecución de procesos en Windows.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { Workbook } = require('exceljs');
const spawn = require('cross-spawn');
require.extensions['.ts'] = (mod, archivo) => mod._compile(ts.transpileModule(fs.readFileSync(archivo, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText.replace(/require\("@\/([^\"]+)"\)/g, (_, ruta) => `require(${JSON.stringify(path.resolve(__dirname, '..', ruta))})`), archivo);
const { crearPlantillaPuestos, leerPuestosExcel } = require('../componentes/organizacion/excel-puestos.ts');
const { generarExcel } = require('../modulos/excel-indicadores.ts');

async function main() {
  const contexto = {
    empresa: { id: 'prueba', nombreComercial: 'Empresa ficticia', razonSocial: 'Empresa ficticia SA' },
    sedes: [{ id: 'sede', empresaId: 'prueba', nombre: 'Sede ficticia' }, { id: 'ajena', empresaId: 'otra', nombre: 'Ajena' }],
    procesos: [{ id: 'proceso', empresaId: 'prueba', sedeId: 'sede', nombre: 'Proceso ficticio' }], puestos: [],
  };
  const libro = crearPlantillaPuestos(contexto);
  libro.getWorksheet('Puestos').addRow(['Técnico demo', 'prueba', 'sede', 'proceso', 'Sí', 'Descripción ñ', '', 'Sí', 'Formación', '', '2026-12-20', 'Revisar']);
  libro.getWorksheet('Permisos').addRow(['Técnico demo', 'organizacion', 'Lectura']);
  const buffer = await libro.xlsx.writeBuffer();
  const lectura = await leerPuestosExcel(buffer, contexto);
  assert.deepEqual(lectura.errores, []);
  assert.equal(lectura.filas.length, 1);
  assert.equal(lectura.filas[0].datos.nombre, 'Técnico demo');
  assert.equal(lectura.filas[0].datos.sedeId, 'sede');
  assert.deepEqual(lectura.filas[0].datos.procesoIds, ['proceso']);
  assert.equal(lectura.filas[0].datos.permisos.organizacion, 'Lectura');
  const reabierto = new Workbook(); await reabierto.xlsx.load(buffer);
  assert.deepEqual(reabierto.worksheets.map(h => h.name), ['Puestos', 'Permisos', 'Referencias']);
  assert(!reabierto.getWorksheet('Referencias').getSheetValues().flat().includes('ajena'));
  libro.getWorksheet('Puestos').getCell('B2').value = 'otra';
  assert((await leerPuestosExcel(await libro.xlsx.writeBuffer(), contexto)).errores.some(e => e.includes('empresa activa')));
  libro.getWorksheet('Puestos').getCell('B2').value = 'prueba';
  libro.getWorksheet('Puestos').addRow(libro.getWorksheet('Puestos').getRow(2).values);
  assert((await leerPuestosExcel(await libro.xlsx.writeBuffer(), contexto)).errores.some(e => e.includes('duplicado')));
  await assert.rejects(leerPuestosExcel(Buffer.from('No es XLSX'), contexto));
  const reporte = new Workbook();
  await reporte.xlsx.load(await generarExcel('Indicadores', 'Empresa ficticia', '05/12/2026', ['Nombre', 'Valor'], [['Índice demo', '25'], ['Sin datos', '0']]));
  const hoja = reporte.getWorksheet('Demostración');
  assert.equal(hoja.getCell('A2').value, 'Indicadores');
  assert.equal(hoja.getCell('A4').value, 'Índice demo');
  assert.equal(hoja.getCell('B4').value, '25');
  assert.equal(hoja.views[0].ySplit, 3);
  const vacio = new Workbook(); await vacio.xlsx.load(await generarExcel('Vacío', 'Demo', '', ['Nombre'], []));
  assert.equal(vacio.getWorksheet('Demostración').rowCount, 3);
  // Sin shell: los metacaracteres deben conservarse como argumentos literales.
  const argumentos = ['espacio y acento á', 'comilla"interna', 'barra\\', '& echo NO_EJECUTAR'];
  const proceso = spawn.sync(process.execPath, ['-e', 'process.stdout.write(JSON.stringify(process.argv.slice(1)))', ...argumentos], { encoding: 'utf8' });
  assert.equal(proceso.status, 0, proceso.stderr);
  assert.deepEqual(JSON.parse(proceso.stdout), argumentos);
  const ausente = spawn.sync('aytana-ejecutable-inexistente-demo', [], { encoding: 'utf8' });
  assert.equal(ausente.error.code, 'ENOENT');
  console.log('OK: XLSX puestos y permisos, aislamiento, duplicados, archivo inválido, reportes/estado vacío, reapertura y argumentos de cross-spawn.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
