import Link from "next/link";
import type { ReactNode } from "react";
import { gruposModulos, seccionesPrincipales, type Modulo } from "@/modulos/catalogo";

type Props = {
  empresa: string;
  nombre: string;
  descripcion: string;
  accion?: ReactNode;
  resumen: { titulo: string; cantidad: number; url: string }[] | { titulo: string; valor: string }[];
  destino: (modulo: Modulo) => string | undefined;
  mostrarGuiaDemo?: boolean;
  children?: ReactNode;
};

export default function InicioEmpresa({ empresa, nombre, descripcion, accion, resumen, destino, mostrarGuiaDemo, children }: Props) {
  return (
    <main>
      <div className="nero-titulo">
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <p className="nero-sobretitulo">{empresa}</p>
          <h1>Hola, {nombre.split(" ")[0]}</h1>
          <p>{descripcion}</p>
        </div>
        {accion}
      </div>
      <dl className={resumen.length === 4 ? "nero-resumen nero-resumen-cuatro" : "nero-resumen"}>
        {resumen.map(item => <div className="nero-tarjeta min-w-0" key={item.titulo}>
          {"cantidad" in item ? <>
            <dt><Link className="nero-enlace" href={item.url}>{item.titulo}</Link></dt>
            <dd>{item.cantidad}</dd>
          </> : <>
            <dt>{item.titulo}</dt>
            <dd className="text-base [overflow-wrap:anywhere]">{item.valor}</dd>
          </>}
        </div>)}
      </dl>
      {children}
      {gruposModulos.map(grupo => {
        const contratistas = grupo.titulo === "Gestión de contratistas";
        return <section key={grupo.titulo} className="nero-seccion-modulos">
          <h2>{contratistas ? grupo.titulo : "Módulos del sistema"}</h2>
          {mostrarGuiaDemo && <p className="nero-texto-secundario">{contratistas
            ? "Ocho módulos en fase de estructura y navegación. Funcionalidades pendientes de implementación."
            : "Explora las pestañas y sus flujos de demostración."}</p>}
          <div className="nero-modulos-grid">
            {grupo.modulos.map(modulo => {
              const url = destino(modulo);
              const contenido = <>
                <span className="nero-etiqueta">{!url ? "No disponible" : mostrarGuiaDemo ? seccionesPrincipales(modulo).length + " apartados" : "Disponible"}</span>
                <h3 className="mb-2 font-bold">{modulo.titulo}</h3>
                <p className="text-sm leading-relaxed text-slate-600">{modulo.descripcion}</p>
              </>;
              return url
                ? <Link className="nero-tarjeta nero-modulo-enlace" key={modulo.id} href={url}>{contenido}</Link>
                : <article key={modulo.id} className="nero-tarjeta">{contenido}</article>;
            })}
          </div>
        </section>;
      })}
    </main>
  );
}
