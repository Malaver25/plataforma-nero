const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const { Workbook } = require("exceljs");
// Carga el modelo de la aplicación con sus dependencias TypeScript reales.
require.extensions[".ts"] = (mod, archivo) => {
  const js = ts.transpileModule(fs.readFileSync(archivo, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  mod._compile(js, archivo);
};
const { analizar, plazo, coincide, tipos } = require("../modulos/indicadores-contratistas.ts");
const { generarExcel } = require("../modulos/excel-indicadores.ts");
const fila = (clave, id, valores, estado = "Aprobado") => ({ empresaId: "A", clave: "gosst-" + clave, id, valores, nombre: id, estado });
const datos = [
  fila("proyectos/proyectos","obra",{ codigo:"OB1", contratista:"Empresa", trabajadores:"ana" }),
  fila("trabajadores/registro","ana",{ numeroDocumento:"123456" },"Activo"),
  fila("conductores/registro","chofer",{ trabajador:"ana" }),
  fila("vehiculos/registro","camion",{ placa:"ABC", proyecto:"obra" }),
  fila("equipos/inicio","equipo",{ codigo:"EQ001", proyecto:"obra" }),
  fila("proyectos/iperc","i1",{ proyecto:"obra" }), fila("proyectos/iperc","i2",{ proyecto:"obra" }),
  fila("proyectos/pets","pets",{ proyecto:"obra" },"Pendiente de evaluación"),
  fila("trabajadores/sctr","actual",{ trabajadores:"ana", inicioVigencia:"2026-01-01", finVigencia:"2026-06-15" }),
  fila("trabajadores/sctr","viejo",{ trabajadores:"ana", inicioVigencia:"2025-01-01", finVigencia:"2025-06-15" }),
  fila("conductores/licencia","lic",{ conductor:"chofer", inicioVigencia:"2026-01-01", finVigencia:"2026-06-01" }),
  fila("vehiculos/soat","seguro",{ vehiculo:"camion", inicioVigencia:"2026-06-02", finVigencia:"2027-01-01" }),
  fila("equipos/inspeccion","pendiente",{ equipo:"equipo", inicioVigencia:"2026-01-01", finVigencia:"2026-06-16" },"Pendiente de evaluación"),
  {...fila("proyectos/plan-emergencia","externo",{proyecto:"obra"}),empresaId:"B"},
  {...fila("proyectos/plan-emergencia","archivado",{proyecto:"obra"}),archivado:true},
];
const consultar = (fecha, permiso = () => true) => analizar(datos, [], "A", "Empresa", fecha, 14, permiso);
async function comprobar() {
  const { documentos, resumen, recursos } = consultar("2026-06-01");
  const doc = id => documentos.find(d => d.registro?.id === id);
  assert.equal(resumen[0][6],"33% parcial (proyecto)");
  assert.equal(resumen[0][5],"1 conformes de 2 registrados");
  assert.equal(doc("externo"),undefined);
  assert.equal(doc("archivado"),undefined);
  assert.deepEqual(doc("actual").categorias,[1,3]);
  assert(!doc("viejo").cumple && !doc("viejo").categorias.includes(0));
  assert(doc("lic").cumple && doc("lic").categorias.includes(1));
  assert(!doc("seguro").cumple && doc("seguro").vigencia === "Futura");
  assert.deepEqual(doc("pendiente").categorias,[2]);
  assert(consultar("2026-06-16").documentos.find(d=>d.registro?.id==="actual").categorias.includes(0));
  assert.equal(recursos.find(r=>r.id==="chofer").trabajador,"ana");
  assert.deepEqual(recursos.find(r=>r.id==="ana").proyectos,["obra"]);
  assert(!consultar("2026-06-01", k=>!k.startsWith("gosst-trabajadores")).recursos.some(r=>r.id==="ana" || r.id==="chofer"));
  assert(!tipos.find(t=>t.clave.endsWith("/poliza-trec")).formulario);
  assert(tipos.find(t=>t.clave.endsWith("/iperc")).formulario);
  assert(coincide(" abC ","ABC","Camión"));
  assert.deepEqual([null,"0","31","30","1","14"].map(plazo),[14,14,14,30,1,14]);
  const bytes = await generarExcel("Cobertura","Empresa","2026-06-01",["Proyecto","Cobertura"],[["OB1",resumen[0][6]]]);
  const libro = new Workbook();
  await libro.xlsx.load(bytes);
  const hoja = libro.getWorksheet(1);
  assert.match(hoja.getCell("A1").value,/demostración/);
  assert.equal(hoja.getCell("B2").value,"Empresa");
  assert.equal(hoja.getCell("B4").value,resumen[0][6]);
  console.log("OK · integración, cobertura, permisos, filtros, vencimientos, aislamiento y Excel.");
}
comprobar().catch(error=>{ console.error(error); process.exitCode=1; });
