import { Workbook, type CellValue, type Row, type Worksheet } from "exceljs";
import { funcionesPuesto, nivelesAcceso, type Borrador, type Proceso, type Puesto, type Sede } from "@/datos-demo/organizacion";
import { riesgosPuestoAdmitidos } from "@/modulos/configuracion-puestos";

const columnasPuestos = [
  "Nombre del puesto", "Organización", "Sede", "Procesos", "¿Requiere validación periódica?",
  "Descripción del puesto", "Otros detalles y características del puesto", "Características visibles para el puesto",
  "Requisitos y competencias", "Riesgo del puesto", "Próxima revisión", "Funciones y responsabilidades",
];
const columnasPermisos = ["Nombre del puesto", "Código de función", "Nivel de acceso"];
const riesgos = riesgosPuestoAdmitidos;
const normalizar = (texto: string) => texto.trim().replace(/\s+/g, " ").toLocaleLowerCase();

export type ContextoExcelPuestos = {
  empresa: { id: string; nombreComercial: string; razonSocial: string };
  sedes: Sede[];
  procesos: Proceso[];
  puestos: Puesto[];
};
type DatosPuesto = Omit<Borrador<Puesto>, "id">;
export type VistaImportacion = {
  filas: { fila: number; sede: string; procesos: string; datos: DatosPuesto }[];
  errores: string[];
};

function encabezado(hoja: Worksheet, titulos: string[]) {
  hoja.columns = titulos.map((header) => ({ header, width: Math.max(22, header.length + 3) }));
  hoja.views = [{ state: "frozen", ySplit: 1 }];
  const fila = hoja.getRow(1);
  fila.font = { bold: true, color: { argb: "FFFFFFFF" } };
  fila.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF17324D" } };
}

export function crearPlantillaPuestos({ empresa, sedes, procesos }: ContextoExcelPuestos) {
  const libro = new Workbook();
  libro.creator = "AYTANA";
  const puestos = libro.addWorksheet("Puestos");
  encabezado(puestos, columnasPuestos);
  puestos.columns.forEach(columna => { columna.numFmt = "@"; });
  puestos.getColumn(11).numFmt = "yyyy-mm-dd";
  puestos.getCell("A1").note = "Obligatorio. Usa un nombre distinto para cada puesto.";
  puestos.getCell("B1").note = "Deja la celda vacía para utilizar la empresa activa.";
  puestos.getCell("C1").note = "Obligatorio. Usa el código o nombre de una sede de la hoja Referencias.";
  puestos.getCell("D1").note = "Usa códigos o nombres de procesos de la misma sede. Separa varios con punto y coma.";
  puestos.getCell("K1").note = "Introduce una fecha de Excel o texto en formato AAAA-MM-DD.";
  const permisos = libro.addWorksheet("Permisos");
  encabezado(permisos, columnasPermisos);
  permisos.columns.forEach(columna => { columna.numFmt = "@"; });
  permisos.getCell("A1").note = "Usa un nombre de la hoja Puestos. Agrega una fila por cada función que quieras configurar.";
  permisos.getCell("B1").note = "Copia el código de la función de la hoja Referencias.";
  permisos.getCell("C1").note = "Usa un nivel de acceso de la hoja Referencias. Las funciones omitidas quedan en Sin acceso.";

  const referencias = libro.addWorksheet("Referencias");
  encabezado(referencias, ["Referencia", "Código o valor", "Nombre", "Código de sede"]);
  referencias.getColumn(3).width = 58;
  referencias.addRow(["Organización", empresa.id, empresa.nombreComercial || empresa.razonSocial]);
  for (const sede of sedes.filter(s => s.empresaId === empresa.id)) referencias.addRow(["Sede", sede.id, sede.nombre]);
  for (const proceso of procesos.filter(p => p.empresaId === empresa.id)) {
    referencias.addRow(["Proceso", proceso.id, proceso.nombre, proceso.sedeId]);
  }
  for (const funcion of funcionesPuesto) referencias.addRow(["Función de permiso", funcion.id, funcion.nombre]);
  for (const nivel of nivelesAcceso) referencias.addRow(["Nivel de acceso", nivel]);
  for (const riesgo of riesgos) referencias.addRow(["Riesgo del puesto", riesgo]);
  referencias.addRows([["Sí/No", "Sí"], ["Sí/No", "No"]]);
  return libro;
}

function texto(valor: CellValue) {
  if (typeof valor === "string") return valor.trim();
  if (valor == null) return "";
  if (typeof valor === "object" && "richText" in valor) return valor.richText.map(parte => parte.text).join("").trim();
}

function fecha(valor: CellValue) {
  const textoFecha = texto(valor);
  if (textoFecha === "") return "";
  if (valor instanceof Date && Number.isFinite(valor.getTime())) {
    const iso = valor.toISOString();
    return !iso.startsWith("0000-") && /^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/.test(iso) ? iso.slice(0, 10) : undefined;
  }
  if (!textoFecha || textoFecha.startsWith("0000-") || !/^\d{4}-\d{2}-\d{2}$/.test(textoFecha)) return;
  const dia = new Date(textoFecha);
  if (Number.isFinite(dia.getTime()) && dia.toISOString().slice(0, 10) === textoFecha) return textoFecha;
}

function referencia<T extends { id: string; nombre: string }>(valor: string, elementos: T[]) {
  const porCodigo = elementos.find(elemento => elemento.id === valor);
  if (porCodigo) return porCodigo;
  const porNombre = elementos.filter(elemento => normalizar(elemento.nombre) === normalizar(valor));
  return porNombre.length === 1 ? porNombre[0] : undefined;
}

export async function leerPuestosExcel(archivo: ArrayBuffer, contexto: ContextoExcelPuestos): Promise<VistaImportacion> {
  const libro = new Workbook();
  await libro.xlsx.load(archivo);
  const { empresa } = contexto;
  const sedes = contexto.sedes.filter(sede => sede.empresaId === empresa.id);
  const procesos = contexto.procesos.filter(proceso => proceso.empresaId === empresa.id);
  const existentes = new Set(contexto.puestos.filter(puesto => puesto.empresaId === empresa.id).map(puesto => normalizar(puesto.nombre)));
  const errores: string[] = [];
  const filas: VistaImportacion["filas"] = [];
  const porNombre = new Map<string, DatosPuesto>();
  const funciones = new Set(funcionesPuesto.map(funcion => funcion.id));

  function recorrer(nombreHoja: string, columnas: string[], leer: (fila: Row, informar: (mensaje: string) => void) => void) {
    const hoja = libro.getWorksheet(nombreHoja);
    if (!hoja || columnas.some((titulo, i) => texto(hoja.getRow(1).getCell(i + 1).value) !== titulo)) {
      errores.push(`${nombreHoja}, fila 1: faltan la hoja o los encabezados de la plantilla.`);
      return;
    }
    hoja.eachRow((fila, numero) => {
      if (numero === 1 || columnas.every((_, i) => texto(fila.getCell(i + 1).value) === "")) return;
      leer(fila, (mensaje) => errores.push(`${nombreHoja}, fila ${numero}: ${mensaje}`));
    });
  }

  recorrer("Puestos", columnasPuestos, (fila, informar) => {
    const leerTexto = (columna: number) => {
      const valor = texto(fila.getCell(columna).value);
      if (valor === undefined) informar(`«${columnasPuestos[columna - 1]}» debe contener texto simple.`);
      return valor ?? "";
    };
    const leerBinario = (columna: number) => {
      const valor = normalizar(leerTexto(columna));
      if (valor && !["sí", "si", "no"].includes(valor)) informar(`«${columnasPuestos[columna - 1]}» debe ser Sí o No.`);
      return valor === "sí" || valor === "si";
    };
    const nombre = leerTexto(1);
    const clave = normalizar(nombre);
    if (!clave || nombre.replace(/\s+/g, " ").length > 120) informar("Escribe un nombre de hasta 120 caracteres.");
    if (existentes.has(clave)) informar("El nombre ya existe en la empresa activa.");
    if (porNombre.has(clave)) informar("El nombre está duplicado en el archivo.");

    const organizacion = normalizar(leerTexto(2));
    if (organizacion && ![empresa.id, empresa.nombreComercial, empresa.razonSocial].some(valor => normalizar(valor) === organizacion)) {
      informar("La organización debe corresponder a la empresa activa.");
    }
    const sedeTexto = leerTexto(3);
    const sede = referencia(sedeTexto, sedes);
    if (!sede) informar("Indica una sede de la empresa activa con un código o nombre inequívoco.");
    const procesosTexto = leerTexto(4);
    const procesosSede = procesos.filter(proceso => proceso.sedeId === sede?.id);
    const procesoIds: string[] = [];
    for (const valor of procesosTexto.split(";").map(parte => parte.trim()).filter(Boolean)) {
      const proceso = referencia(valor, procesosSede);
      if (proceso) procesoIds.push(proceso.id);
      else informar(`El proceso «${valor}» no existe en la sede seleccionada o su nombre es ambiguo.`);
    }
    const riesgoTexto = leerTexto(10);
    const riesgo = riesgos.find(valor => normalizar(valor) === normalizar(riesgoTexto));
    if (riesgoTexto && !riesgo) informar("El nivel de riesgo no es válido.");
    const revision = fecha(fila.getCell(11).value);
    if (revision === undefined) informar("La próxima revisión debe ser una fecha válida (AAAA-MM-DD).");

    const datos: DatosPuesto = {
      nombre, sedeId: sede?.id ?? "", procesoIds, permisos: {},
      requiereValidacionPeriodica: leerBinario(5), descripcionPuesto: leerTexto(6),
      otrosDetalles: leerTexto(7), caracteristicasVisibles: leerBinario(8),
      requisitos: leerTexto(9), riesgo: riesgo ?? "Sin evaluar", revision: revision ?? "",
      responsabilidades: leerTexto(12),
    };
    if (datos.responsabilidades.length > 2000) informar("Las responsabilidades admiten hasta 2000 caracteres.");
    filas.push({ fila: fila.number, sede: sede?.nombre ?? sedeTexto, procesos: procesosTexto, datos });
    if (clave && !porNombre.has(clave)) porNombre.set(clave, datos);
  });

  recorrer("Permisos", columnasPermisos, (fila, informar) => {
    const [nombre, funcion, nivel] = columnasPermisos.map((_, i) => texto(fila.getCell(i + 1).value));
    const puesto = nombre ? porNombre.get(normalizar(nombre)) : undefined;
    const acceso = nivel ? nivelesAcceso.find(valor => normalizar(valor) === normalizar(nivel)) : undefined;
    if (!puesto) informar("Indica un nombre de puesto de la hoja Puestos.");
    if (!funcion || !funciones.has(funcion)) informar("El código de función no pertenece a la matriz actual.");
    if (!acceso) informar("El nivel de acceso no pertenece a la matriz actual.");
    if (!puesto || !funcion || !funciones.has(funcion) || !acceso) return;
    if (Object.hasOwn(puesto.permisos, funcion)) informar("La función está duplicada para este puesto.");
    else puesto.permisos[funcion] = acceso;
  });

  if (!filas.length && !errores.length) errores.push("Puestos, fila 2: agrega al menos un puesto.");
  return { filas, errores };
}
