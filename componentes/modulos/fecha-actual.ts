"use client";
import { useState, useSyncExternalStore } from "react";
// Captura el reloj al suscribirse, nunca durante el render ni la hidratación.
export function useFechaActual() {
  const [reloj] = useState(() => {
    let fecha = "";
    return {
      suscribir(notificar: () => void) {
        fecha = new Date().toISOString().slice(0, 10);
        notificar();
        return () => {};
      },
      leer: () => fecha,
    };
  });
  return useSyncExternalStore(reloj.suscribir, reloj.leer, () => "");
}
