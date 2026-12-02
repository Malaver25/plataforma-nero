import { jsPDF } from "jspdf";

export type SeccionPuesto = {
  titulo: string;
  campos: [etiqueta: string, valor: string][];
};

export function crearPdfFicha(nombre: string, secciones: SeccionPuesto[], opciones = { titulo: "Ficha de puesto", pie: "Personas | Puestos" }) {
  const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true, putOnlyUsedFonts: true });
  const margen = 48;
  const ancho = pdf.internal.pageSize.getWidth();
  const alto = pdf.internal.pageSize.getHeight();
  const limite = alto - 58;
  let y = margen;

  pdf.setProperties({ title: `AYTANA | ${opciones.titulo} - ${nombre}`, creator: "AYTANA" });

  function reservar(espacio: number) {
    if (y + espacio <= limite) return;
    pdf.addPage();
    y = margen;
  }

  function escribir(texto: string, tamano: number, negrita = false, sangria = 0) {
    pdf.setFont("helvetica", negrita ? "bold" : "normal");
    pdf.setFontSize(tamano);
    pdf.setTextColor(negrita ? "#17324D" : "#293D50");
    const lineas: string[] = pdf.splitTextToSize(texto.normalize("NFC"), ancho - margen * 2 - sangria);
    for (const linea of lineas) {
      reservar(tamano + 4);
      pdf.text(linea, margen + sangria, y + tamano);
      y += tamano + 4;
    }
  }

  escribir("AYTANA | " + opciones.titulo, 12, true);
  y += 6;
  escribir(nombre, 22, true);
  y += 14;

  for (const { titulo, campos } of secciones) {
    reservar(65);
    pdf.setDrawColor("#DBB344");
    pdf.line(margen, y, ancho - margen, y);
    y += 8;
    escribir(titulo, 15, true);
    y += 8;
    for (const [etiqueta, valor] of campos) {
      reservar(30);
      escribir(etiqueta, 10, true);
      escribir(valor, 11, false, 8);
      y += 5;
    }
    y += 12;
  }

  const paginas = pdf.getNumberOfPages();
  for (let pagina = 1; pagina <= paginas; pagina++) {
    pdf.setPage(pagina);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor("#52667A");
    pdf.text(opciones.pie, margen, alto - 32);
    pdf.text(`${pagina} / ${paginas}`, ancho - margen, alto - 32, { align: "right" });
  }

  return pdf;
}

export function descargarPdfPuesto(nombre: string, secciones: SeccionPuesto[]) {
  const pdf = crearPdfFicha(nombre, secciones);
  const nombreArchivo = nombre.normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
  pdf.save(`aytana-puesto-${nombreArchivo || "documento"}.pdf`);
}
