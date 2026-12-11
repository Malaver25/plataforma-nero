import type { ReactNode } from "react";

export type VistaCarga = "tabla" | "dashboard" | "indicadores" | "formulario" | "detalle" | "tarjetas" | "calendario" | "documentos" | "sesion";

export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`aytana-skeleton block rounded ${className}`} />;
}

function repetir(cantidad: number, elemento: (indice: number) => ReactNode) {
  return Array.from({ length: cantidad }, (_, indice) => elemento(indice));
}

function Indicadores() {
  return <div className="nero-resumen">{repetir(3, i =>
    <div className="nero-tarjeta" key={i}><Skeleton className="mb-3 h-3 w-24" /><Skeleton className="h-7 w-12" /></div>
  )}</div>;
}

function Tabla() {
  return <div className="nero-tabla overflow-hidden">{repetir(6, i =>
    <div key={i} className={`grid grid-cols-[2fr_1fr_1fr] items-center gap-5 border-b border-nero-azul-suave px-3 py-4 sm:grid-cols-[2fr_1fr_1fr_1fr_1fr] ${i === 0 ? "bg-nero-azul-suave" : ""}`}>
      {repetir(5, j => <Skeleton key={j} className={`h-3 w-3/4 ${j > 2 ? "hidden sm:block" : ""}`} />)}
    </div>
  )}</div>;
}

export function SkeletonSelector() {
  return <div aria-hidden="true" className="relative">
    <Skeleton className="h-10 w-full" />
    <span className="absolute right-4 top-4 size-2 rotate-45 border-b border-r border-nero-azul/25" />
  </div>;
}

function Campos({ lectura = false }: { lectura?: boolean }) {
  return <div className="grid gap-5 sm:grid-cols-2">{repetir(6, i =>
    <div key={i}><Skeleton className="mb-2 h-3 w-24" />{!lectura && i === 1 ? <SkeletonSelector /> : <Skeleton className={lectura ? "h-4 w-2/3" : "h-10 w-full"} />}</div>
  )}</div>;
}

function Contenido({ vista }: { vista: VistaCarga }) {
  switch (vista) {
    case "tabla": return <Tabla />;
    case "documentos": return <><Skeleton className="mb-4 h-10 w-full max-w-xs" /><Tabla /></>;
    case "indicadores": return <Indicadores />;
    case "dashboard": return <><Indicadores /><div className="nero-tarjeta flex h-40 items-end gap-4">{["h-1/3","h-2/3","h-1/2","h-3/4","h-full"].map(h => <Skeleton key={h} className={`flex-1 ${h}`} />)}</div></>;
    case "calendario": return <div className="grid grid-cols-7 gap-1">{repetir(35, i => <Skeleton key={i} className="h-10 sm:h-14" />)}</div>;
    case "tarjetas": return <div className="nero-columnas">{repetir(2, i => <div key={i} className="nero-tarjeta"><Skeleton className="mb-3 h-5 w-1/3" /><Skeleton className="h-3 w-2/3" /></div>)}</div>;
    case "sesion": return <div className="nero-tarjeta mx-auto w-full max-w-md space-y-5"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>;
    default: return <div className="nero-tarjeta"><Campos lectura={vista === "detalle"} /></div>;
  }
}

export function Carga({ vista, etiqueta = "Cargando contenido" }: { vista: VistaCarga; etiqueta?: string }) {
  return <div className="min-w-0">
    <span role="status" className="sr-only">{etiqueta}</span>
    <div role="group" aria-label={etiqueta} aria-busy="true"><div aria-hidden="true"><Contenido vista={vista} /></div></div>
  </div>;
}
