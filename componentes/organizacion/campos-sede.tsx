export const camposSede = [
  ["nombre", "Denominación", "nombre-registro", 120],
  ["direccion", "Dirección", "direccion-sede", 250],
  ["acronimo", "Acrónimo", "sede-acronimo", 120],
  ["localidad", "Localidad", "sede-localidad", 120],
  ["provincia", "Provincia", "sede-provincia", 120],
  ["pais", "País", "sede-pais", 120],
] as const;
type Campo = typeof camposSede[number][0];
export type ValoresSede = Partial<Record<Campo, string>>;

export function CamposSede({ valores, cambiar, errores = {} }: {
  valores: ValoresSede; cambiar: (campo: Campo, valor: string) => void; errores?: ValoresSede;
}) {
  return camposSede.map(([campo, etiqueta, id, max]) => <div className="nero-campo" key={campo}>
    <label htmlFor={id}>{etiqueta}{campo === "nombre" && " *"}</label>
    <input id={id} value={valores[campo] ?? ""} required={campo === "nombre"} autoFocus={campo === "nombre"}
      maxLength={max} onChange={e => cambiar(campo, e.target.value)}
      aria-invalid={!!errores[campo]} aria-describedby={errores[campo] ? id + "-error" : undefined} />
    {errores[campo] && <small id={id + "-error"} role="alert" className="text-red-700">{errores[campo]}</small>}
  </div>);
}
