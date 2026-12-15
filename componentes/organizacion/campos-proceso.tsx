import type { ReactNode } from "react";

export type ErroresProceso = Partial<Record<"nombre" | "sedeId" | "tipo" | "descripcion", string>>;

export function validarEstructura(valores: { nombre: string; sedeId: string; descripcion: string | null }, registro: string) {
  const fallos: Omit<ErroresProceso, "tipo"> = {};
  const nombre = valores.nombre.trim();
  if (!nombre) fallos.nombre = "Escribe el nombre del " + registro + ".";
  else if (/\p{Cc}/u.test(nombre) || nombre.length > 120) fallos.nombre = "Usa hasta 120 caracteres sin caracteres de control.";
  if (!valores.sedeId) fallos.sedeId = "Selecciona una sede.";
  if (valores.descripcion?.includes("\0") || (valores.descripcion?.length ?? 0) > 2000) fallos.descripcion = "Revisa la descripción. Admite hasta 2000 caracteres.";
  return fallos;
}

export function CamposProceso<T extends string>({ valores, sedes, tipos, cambiar, errores, children }: {
  valores: { nombre: string; sedeId: string; tipo: T; descripcion: string | null };
  sedes: { id: string; nombre: string }[];
  tipos: readonly { valor: T; etiqueta: string }[];
  cambiar: (cambio: { nombre: string } | { sedeId: string } | { tipo: T } | { descripcion: string }) => void;
  errores?: ErroresProceso; children: ReactNode;
}) {
  return <CamposEstructura valores={valores} sedes={sedes} cambiar={cambiar} errores={errores} descripcionId="descripcion-proceso">
    {children}
    <div className="nero-campo">
      <label htmlFor="tipo-proceso">Tipo de proceso *</label>
      <select id="tipo-proceso" required value={valores.tipo} onChange={e => {
        const opcion = tipos.find(t => t.valor === e.target.value);
        if (opcion) cambiar({ tipo: opcion.valor });
      }}>
        {tipos.map(t => <option key={t.valor} value={t.valor}>{t.etiqueta}</option>)}
      </select>
    </div>
  </CamposEstructura>;
}

export function CamposEstructura({ valores, sedes, cambiar, errores, children, descripcionId }: {
  valores: { nombre: string; sedeId: string; descripcion: string | null };
  sedes: { id: string; nombre: string }[];
  cambiar: (cambio: { nombre: string } | { sedeId: string } | { descripcion: string }) => void;
  errores?: ErroresProceso; children: ReactNode; descripcionId: string;
}) {
  return <>
    <div className="nero-campo">
      <label htmlFor="nombre-registro">Nombre *</label>
      <input id="nombre-registro" required autoFocus maxLength={120} value={valores.nombre}
        onChange={e => cambiar({ nombre: e.target.value })} aria-invalid={!!errores?.nombre}
        aria-describedby={errores?.nombre ? "error-nombre" : undefined} />
      {errores?.nombre && <small className="text-red-700" role="alert" id="error-nombre">{errores.nombre}</small>}
    </div>
    <div className="nero-campo">
      <label htmlFor="sede-registro">Sede *</label>
      <select id="sede-registro" required value={valores.sedeId} onChange={e => cambiar({ sedeId: e.target.value })}
        aria-invalid={!!errores?.sedeId} aria-describedby={errores?.sedeId ? "error-sede" : undefined}>
        <option value="">Selecciona una sede</option>
        {sedes.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
      </select>
      {errores?.sedeId && <small className="text-red-700" role="alert" id="error-sede">{errores.sedeId}</small>}
    </div>
    {children}
    <div className="nero-campo nero-ancho-completo">
      <label htmlFor={descripcionId}>Descripción</label>
      <textarea id={descripcionId} value={valores.descripcion ?? ""} rows={3} maxLength={2000}
        onChange={e => cambiar({ descripcion: e.target.value })} aria-invalid={!!errores?.descripcion}
        aria-describedby={errores?.descripcion ? "error-descripcion" : undefined} />
      {errores?.descripcion && <small className="text-red-700" role="alert" id="error-descripcion">{errores.descripcion}</small>}
    </div>
  </>;
}
