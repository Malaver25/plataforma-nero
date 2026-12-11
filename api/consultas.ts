"use client";
import { useEffect, useState } from 'react';
import { mensajeApi } from './cliente';
export function useConsultaApi<T>(clave: string, cargar: (signal: AbortSignal) => Promise<T>) {
  const [revision, setRevision] = useState(0);
  const [resultado, setResultado] = useState<{ clave: string; revision: number; data?: T; error?: string }>();
  useEffect(() => {
    const control = new AbortController();
    cargar(control.signal).then(data => { if (!control.signal.aborted) setResultado({ clave, revision, data }); })
      .catch(e => { if (!control.signal.aborted) setResultado({ clave, revision, error: mensajeApi(e) }); });
    return () => control.abort();
  }, [clave, cargar, revision]);
  const actual = resultado?.clave === clave && resultado.revision === revision ? resultado : undefined;
  return { data: actual?.data, error: actual?.error, cargando: !actual, reintentar: () => setRevision(r => r + 1) };
}

export function useDebounce<T>(valor: T, demora = 400) {
  const [confirmado, confirmar] = useState(valor);
  useEffect(() => {
    const timer = setTimeout(() => confirmar(valor), demora);
    return () => clearTimeout(timer);
  }, [valor, demora]);
  return confirmado;
}
