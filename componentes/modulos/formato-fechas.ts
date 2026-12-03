"use client";
import { useSyncExternalStore } from "react";

const suscribirCliente = () => () => {};
const esCliente = () => true;
const esServidor = () => false;

export function fechaVisible(valor: string | undefined, cliente: boolean): string {
  if (!valor) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor.split("-").reverse().join("/");
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  if (!cliente) return "…";
  return new Intl.DateTimeFormat("es-PE", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(fecha);
}

export function useFormatoFechas() {
  const cliente = useSyncExternalStore(suscribirCliente, esCliente, esServidor);
  return (valor: string | undefined) => fechaVisible(valor, cliente);
}
