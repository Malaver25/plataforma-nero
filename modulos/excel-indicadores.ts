import { Workbook } from "exceljs";

export async function generarExcel(titulo: string, empresa: string, fecha: string, columnas: string[], filas: string[][]) {
  const libro = new Workbook();
  const hoja = libro.addWorksheet("Demostración");
  hoja.addRows([["AYTANA · Reporte de demostración"], [titulo, empresa, fecha], columnas, ...filas]);
  hoja.getRow(3).font = { bold: true };
  hoja.columns.forEach((col, i) => { col.width = Math.min(55, Math.max(18, columnas[i]?.length || 0)); });
  hoja.views = [{ state: "frozen", ySplit: 3 }];
  return libro.xlsx.writeBuffer();
}
