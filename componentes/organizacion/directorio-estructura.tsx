"use client";

import { useCallback, useState, type ComponentType, type ReactNode } from "react";
import type { UsuarioEmpresaApi } from "@/api/contratos";
import { bloqueoSedeActivos, mensajeApi } from "@/api/cliente";
import { useConsultaApi, useDebounce } from "@/api/consultas";
import { Carga } from "@/componentes/estructura/skeleton";
import { AccionesRegistro } from "@/componentes/modulos/acciones-registro";
import { EstadoVacio, Paginacion, TablaResponsiva, TarjetaRegistro } from "@/componentes/modulos/presentacion-compartida";

type Registro = { id: string; conDependencias?: boolean; conActivos?: boolean };
type Pagina<T> = { filas: T[]; total: number; pagina: number; limite: number };
export type PropsEditor<T> = { anterior?: T; membresiaId: string; cerrar: (mensaje: string) => void };

const textos = {
  normas: { titulo: "Normas y objetivos", singular: "norma u objetivo", alta: "Nueva norma u objetivo", baja: "Registro archivado.",
    descripcion: "Consulta las normas y objetivos de tu empresa.", bloqueo: "Revisa las referencias vinculadas." },
  activos: { titulo: "Activos", singular: "activo", alta: "Nuevo activo", baja: "Activo archivado.",
    descripcion: "Consulta la ubicación, propiedad y configuración de los activos.", bloqueo: "Revisa los registros vinculados antes de archivar." },
  departamentos: { titulo: "Departamentos", singular: "departamento", alta: "Nuevo departamento", baja: "Departamento archivado.",
    descripcion: "Organiza los departamentos de cada sede y sus responsables.", bloqueo: "Reasigna los subdepartamentos antes de eliminar este departamento." },
  sedes: { titulo: "Sedes", singular: "sede", alta: "Nueva sede", baja: "Sede archivada.",
    descripcion: "Registra los centros de trabajo de tu organización.", bloqueo: "No se puede eliminar una sede con activos, procesos, departamentos o puestos vinculados." },
  procesos: { titulo: "Procesos", singular: "proceso", alta: "Nuevo proceso", baja: "Proceso archivado.",
    descripcion: "Define las actividades y la sede donde se realizan.", bloqueo: "No se puede eliminar un proceso con subprocesos, departamentos o puestos vinculados." },
};

export function DirectorioEstructura<T extends Registro>({ tipo, usuario, listar, eliminar, Editor, Detalle, nombre, columnas, filtros, controles, accionExtra }: {
  tipo: keyof typeof textos; usuario: UsuarioEmpresaApi;
  listar: (query: string, signal: AbortSignal) => Promise<Pagina<T>>;
  filtros?: string;
  controles?: (query: string, disponible: boolean) => ReactNode;
  accionExtra?: (fila: T, actualizar: (aviso: string) => void) => ReactNode;
  eliminar?: (membresiaId: string, registro: T) => Promise<void>;
  Editor: ComponentType<PropsEditor<T>>; Detalle: ComponentType<{ id: string }>;
  nombre: (registro: T) => string; columnas: Record<string, (registro: T) => ReactNode>;
}) {
  const rotulos = textos[tipo];
  const [texto, buscar] = useState("");
  const [pagina, cambiarPagina] = useState(1);
  const [editor, editar] = useState<T | "nuevo" | null>(null);
  const [mensaje, informar] = useState("");
  const busqueda = useDebounce(texto.trim(), 400);
  const params = new URLSearchParams(filtros);
  params.set("buscar", busqueda);
  params.set("pagina", String(pagina));
  params.set("limite", tipo === "normas" ? "8" : "10");
  const query = params.toString();
  const cargar = useCallback((signal: AbortSignal) => listar(query, signal), [query, listar]);
  const { data, error, cargando, reintentar } = useConsultaApi(query, cargar);
  const puedeCrear = usuario.permisos.includes(tipo + ".crear");
  const puedeEditar = usuario.permisos.includes(tipo + ".editar");
  const puedeEliminar = usuario.permisos.includes(tipo + ".eliminar");
  function actualizar(aviso: string) {
    editar(null);
    informar(aviso);
    reintentar();
  }
  function acciones(s: T) {
    const botones = <AccionesRegistro nombre={nombre(s)} detalle={<Detalle id={s.id} />}
      editar={puedeEditar ? () => editar(s) : undefined}
      motivoBloqueo={tipo === "sedes" && s.conActivos ? bloqueoSedeActivos : s.conDependencias ? rotulos.bloqueo : undefined}
      confirmacion={<p>Se archivará «{nombre(s)}» y dejará de aparecer en el listado de {tipo}.</p>}
      eliminar={puedeEliminar && eliminar ? async () => {
        try {
          await eliminar(usuario.membresiaId, s);
          actualizar(rotulos.baja);
        } catch (e) { return mensajeApi(e); }
      } : undefined} />;
    return accionExtra ? <div className="flex items-center gap-2">{botones}{accionExtra(s, actualizar)}</div> : botones;
  }
  const enEdicion = editor === "nuevo" ? puedeCrear : editor && puedeEditar;
  const buscador = "buscar-" + rotulos.singular;
  return <>
    <div className="nero-titulo"><div><p className="nero-sobretitulo">Organización</p><h1>{rotulos.titulo}</h1>
      <p>{rotulos.descripcion}</p></div>
      {!enEdicion && puedeCrear && <button className="nero-boton" onClick={() => editar("nuevo")}>{rotulos.alta}</button>}
    </div>
    {enEdicion && editor ? <Editor anterior={editor === "nuevo" ? undefined : editor} membresiaId={usuario.membresiaId}
      cerrar={actualizar} /> : <section className="nero-tarjeta" aria-label={"Listado de " + tipo}>
      {mensaje && <p role="status" className="nero-exito">{mensaje}</p>}
      {controles && <div onChange={() => cambiarPagina(1)}>{controles(query, !cargando && !error && !!data?.total && texto.trim() === busqueda)}</div>}
      <div className="nero-seccion-cabecera">
        <div className="nero-campo"><label htmlFor={buscador}>Buscar {rotulos.singular}</label>
          <input type="search" id={buscador} maxLength={250} value={texto} onChange={e => {
            buscar(e.target.value); cambiarPagina(1); informar("");
          }} />
        </div>
        <button type="button" className="nero-enlace" disabled={cargando} onClick={() => actualizar("")}>Actualizar</button>
      </div>
      {cargando || texto.trim() !== busqueda ? <Carga vista="tabla" etiqueta={"Cargando " + tipo} />
        : error ? <p role="alert" className="nero-error">{error}</p>
        : !data?.total ? <EstadoVacio texto={busqueda ? "No hay " + tipo + " que coincidan con la búsqueda." : "Todavía no hay " + tipo + (tipo === "sedes" || tipo === "normas" ? " registradas." : " registrados.")} />
        : <>
          <TablaResponsiva anchoMinimo={tipo === "departamentos" || tipo === "activos" ? 960 : 640} soloEscritorio>
            <thead><tr>{Object.keys(columnas).map(c => <th key={c}>{c}</th>)}<th>Acciones</th></tr></thead>
            <tbody>{data.filas.map(s => <tr key={s.id}>
              {Object.entries(columnas).map(([c, valor]) => <td key={c}>{valor(s)}</td>)}
              <td>{acciones(s)}</td></tr>)}</tbody>
          </TablaResponsiva>
          <div className="grid gap-3 md:hidden [overflow-wrap:anywhere]">{data.filas.map(s =>
            <TarjetaRegistro key={s.id} codigo={rotulos.titulo} titulo={nombre(s)} acciones={acciones(s)}>
              {Object.entries(columnas).slice(1).map(([c, valor]) => <p key={c}>{c} · {valor(s)}</p>)}
            </TarjetaRegistro>)}</div>
          <Paginacion total={data.total} pagina={data.pagina} porPagina={data.limite} cambiar={cambiarPagina}
            singular={tipo === "normas" ? "registro" : rotulos.singular} plural={tipo === "normas" ? "registros" : tipo} />
        </>}
    </section>}
  </>;
}
