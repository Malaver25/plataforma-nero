// Fechas civiles ISO; no dependen de la zona horaria ni del reloj del render.
export type VigenciaDocumental = "Sin definir" | "Fechas inválidas" | "Futura" | "Vigente" | "Vencida";
export function fechaValida(valor: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const fecha = new Date(valor + "T00:00:00Z");
  return Number.isFinite(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
}
// Duración en meses naturales; ajusta el día al último del mes de destino.
export function finVigencia(inicio: string, meses: number): string {
  if (!fechaValida(inicio) || !Number.isInteger(meses) || meses < 1 || meses > 1200) return "";
  const fecha = new Date(inicio + "T00:00:00Z");
  const dia = fecha.getUTCDate();
  fecha.setUTCDate(1);
  fecha.setUTCMonth(fecha.getUTCMonth() + meses);
  const ultimo = new Date(fecha.getTime());
  ultimo.setUTCMonth(ultimo.getUTCMonth() + 1, 0);
  fecha.setUTCDate(Math.min(dia, ultimo.getUTCDate()));
  return fecha.getUTCFullYear() > 9999 ? "" : fecha.toISOString().slice(0, 10);
}
export function estadoVigencia(inicio: string, fin: string, hoy: string): VigenciaDocumental {
  if (!inicio || !fin || !hoy) return "Sin definir";
  if (![inicio, fin, hoy].every(fechaValida) || fin < inicio) return "Fechas inválidas";
  return hoy < inicio ? "Futura" : hoy > fin ? "Vencida" : "Vigente";
}
