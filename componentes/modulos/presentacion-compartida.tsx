import type { ReactNode } from "react";

export function cantidad(total: number, singular: string, plural: string) {
  return total + " " + (total === 1 ? singular : plural);
}

export function EncabezadoApartado({ titulo, descripcion, acciones }: {
  titulo: string; descripcion: string; acciones?: ReactNode;
}) {
  return <header className="flex flex-wrap items-start justify-between gap-3">
    <div><h1 className="text-2xl font-bold tracking-tight">{titulo}</h1><p className="nero-texto-secundario">{descripcion}</p></div>
    {acciones}
  </header>;
}

export function IndicadoresApartado({ indicadores }: { indicadores: { etiqueta: string; valor: number }[] }) {
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
    {indicadores.map(({ etiqueta, valor }) => <div className="nero-tarjeta" key={etiqueta}>
      <p className="text-sm">{etiqueta}</p><strong className="text-2xl">{valor}</strong>
    </div>)}
  </div>;
}

export function BarraFiltros({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-end gap-3 [&_.nero-form-grid]:w-full [&_.nero-form-grid]:gap-3 sm:[&_.nero-form-grid]:grid-cols-3">{children}</div>;
}

export function TablaResponsiva({ children, anchoMinimo, soloEscritorio = false, fija = false }: {
  children: ReactNode; anchoMinimo: number; soloEscritorio?: boolean; fija?: boolean;
}) {
  return <div className={"nero-tabla max-w-full [&_td]:align-top [&_td]:break-words" + (soloEscritorio ? " hidden md:block" : "")}>
    <table style={{ minWidth: anchoMinimo }} className={fija ? "table-fixed" : undefined}>{children}</table>
  </div>;
}

export function TarjetaRegistro({ codigo, titulo, children, acciones }: {
  codigo: string; titulo: string; children: ReactNode; acciones: ReactNode;
}) {
  return <article className="rounded-lg border border-slate-200 p-3">
    <p className="text-xs font-semibold text-slate-500">{codigo}</p>
    <h3 className="mt-1 break-words font-semibold">{titulo}</h3>
    {children}
    <div className="mt-3">{acciones}</div>
  </article>;
}

export function EstadoVacio({ texto, accion }: { texto: string; accion?: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-slate-300 p-5 text-center">
    <span aria-hidden="true" className="text-2xl">▤</span><p>{texto}</p>{accion}
  </div>;
}

export function paginaVisible(pagina: number, total: number, porPagina = 10) {
  return Math.max(1, Math.min(pagina, Math.max(1, Math.ceil(total / porPagina))));
}

export function Paginacion({ total, pagina, cambiar, singular, plural, porPagina = 10 }: {
  total: number; pagina: number; cambiar: (pagina: number) => void; singular: string; plural: string; porPagina?: number;
}) {
  const actual = paginaVisible(pagina, total, porPagina);
  return <div className="nero-acciones mt-3">
    <span>{cantidad(total, singular, plural)} · Página {actual}</span>
    <button type="button" className="nero-boton nero-secundario" disabled={actual === 1} onClick={() => cambiar(actual - 1)}>Anterior</button>
    <button type="button" className="nero-boton nero-secundario" disabled={actual * porPagina >= total} onClick={() => cambiar(actual + 1)}>Siguiente</button>
  </div>;
}

// Conserva los objetos File y la posición: dos archivos pueden compartir nombre.
export function datosAdjuntos(archivos: File[], tipo: (indice: number) => string) {
  return archivos.map((archivo, indice) => ({
    Tipo: tipo(indice), Archivo: archivo, "Tamaño (bytes)": archivo.size,
  }));
}

export function ResumenAdjuntos({ archivos }: { archivos: File[] }) {
  return <>{cantidad(archivos.length, "archivo", "archivos")}</>;
}
