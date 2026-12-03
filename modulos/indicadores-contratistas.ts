import type { Registro } from "@/contexto/modulos-demo";
import type { Usuario } from "@/datos-demo/usuarios";
import { modulosGosst } from "./gosst";
import { catalogoTrabajadores, ids } from "./trabajadores-contratistas";
import { estadoVigencia, fechaValida } from "./vigencia-documental";

const origen = {
  Empresa: "documentos", Proyecto: "proyectos", Trabajador: "trabajadores",
  Conductor: "conductores", "Vehículo/Maquinaria": "vehiculos", "Equipo/Herramienta": "equipos",
};
export type Nivel = keyof typeof origen;
export const niveles = Object.keys(origen) as Nivel[];
export const tipos = niveles.flatMap(nivel => {
  const modulo = "gosst-" + origen[nivel];
  return modulosGosst.find(m => m.id === modulo)!.secciones
    .filter(s => !["registro", "inicio", "proyectos", "trabajadores", "configuracion"].includes(s.id))
    .map(s => ({ nivel, clave: modulo + "/" + s.id, titulo: s.titulo, formulario: !s.modo }));
});
export const grupos = ["Documentos faltantes o vencidos", "Documentos próximos a vencer", "Documentos en evaluación", "Documentos con visto bueno"] as const;
export function plazo(valor: string | null) {
  const n = Number(valor);
  return Number.isInteger(n) && n >= 1 && n <= 30 ? n : 14;
}
export function coincide(busqueda: string, ...campos: string[]) {
  return campos.join(" ").toLocaleLowerCase().includes(busqueda.trim().toLocaleLowerCase());
}
export type Recurso = { id: string; nivel: Nivel; nombre: string; codigo: string; proyectos: string[]; inactivo?: boolean; trabajador?: string; ficha?: boolean };
export function analizar(registros: Registro[], usuarios: Usuario[], empresa: string, nombre: string, fecha: string, dias: number, visible: (clave: string) => boolean) {
  const propios = registros.filter(r => r.empresaId === empresa && !r.archivado && visible(r.clave));
  const porClave = new Map<string, Registro[]>();
  for (const registro of propios) {
    const grupo = porClave.get(registro.clave) || [];
    grupo.push(registro);
    porClave.set(registro.clave, grupo);
  }
  const lista = (clave: string) => porClave.get(clave) || [];
  const proyectos = lista("gosst-proyectos/proyectos");
  const trabajadores: Recurso[] = visible("gosst-trabajadores/registro") ? catalogoTrabajadores(propios, usuarios, empresa).map(t => ({
    nivel: "Trabajador", id: t.id, nombre: t.nombre, codigo: t.valores.numeroDocumento || "", inactivo: t.estado === "Inactivo", ficha: !!t.registro,
    proyectos: proyectos.filter(p => ids(p.valores.trabajadores).includes(t.id)).map(p => p.id),
  })) : [];
  const recursos: Recurso[] = [
    { nivel: "Empresa", id: empresa, nombre, codigo: empresa, proyectos: [] },
    ...proyectos.map(p => ({ nivel: "Proyecto" as const, id: p.id, nombre: p.nombre, codigo: p.valores.codigo, proyectos: [p.id] })),
    ...trabajadores,
  ];
  for (const c of lista("gosst-conductores/registro")) {
    const t = trabajadores.find(t => t.id === c.valores.trabajador);
    if (t) recursos.push({ ...t, nivel: "Conductor", id: c.id, trabajador: t.id });
  }
  for (const nivel of ["Vehículo/Maquinaria", "Equipo/Herramienta"] as const) {
    const equipo = nivel === "Equipo/Herramienta";
    for (const r of lista(equipo ? "gosst-equipos/inicio" : "gosst-vehiculos/registro")) {
      recursos.push({ nivel, id: r.id, nombre: r.valores.descripcion || r.valores.marca || r.nombre, codigo: r.valores.placa || r.valores.codigo, proyectos: proyectos.filter(p => p.id === r.valores.proyecto).map(p => p.id) });
    }
  }
  const vinculos = { Empresa: "", Proyecto: "proyecto", Trabajador: "trabajadores", Conductor: "conductor", "Vehículo/Maquinaria": "vehiculo", "Equipo/Herramienta": "equipo" };
  const indice = new Map<string, Map<string, Registro[]>>();
  for (const tipo of tipos) {
    const asociados = new Map<string, Registro[]>();
    for (const r of lista(tipo.clave)) {
      if (r.valores.fechaRegistro && r.valores.fechaRegistro.slice(0, 10) > fecha) continue;
      const enlaces = tipo.nivel === "Empresa" ? [empresa] : ids(r.valores[vinculos[tipo.nivel]]);
      for (const id of enlaces) {
        const versiones = asociados.get(id) || [];
        versiones.push(r);
        asociados.set(id, versiones);
      }
    }
    indice.set(tipo.clave, asociados);
  }
  const documentos = recursos.flatMap(recurso => tipos.filter(t => t.nivel === recurso.nivel && visible(t.clave)).flatMap(tipo => {
    const encontrados = indice.get(tipo.clave)?.get(recurso.id) || [];
    const versiones: (Registro | undefined)[] = encontrados.length ? encontrados : [undefined];
    const filas = versiones.map(r => {
      const fin = r?.valores.finVigencia || "";
      const sinPlazo = tipo.nivel === "Proyecto" || tipo.clave.endsWith("/hoja-vida");
      const vigencia = sinPlazo && !fin ? "Sin plazo" : estadoVigencia(r?.valores.inicioVigencia || "", fin, fecha);
      const evaluado = !r?.valores.fechaEvaluacion || r.valores.fechaEvaluacion.slice(0,10) <= fecha;
      const estado = r ? evaluado ? r.estado : "Pendiente de evaluación" : "Sin registro";
      const aprobado = ["Aprobado", "Visto bueno"].includes(estado);
      const cumple = aprobado && ["Vigente","Sin plazo"].includes(vigencia);
      const distancia = (Date.parse(fin) - Date.parse(fecha)) / 86400000;
      const categorias: number[] = [];
      if (!r || vigencia === "Vencida" || ["Observado","Rechazado"].includes(estado)) categorias.push(0);
      if (vigencia === "Vigente" && distancia >= 0 && distancia <= dias) categorias.push(1);
      if (estado === "Pendiente de evaluación") categorias.push(2);
      if (aprobado) categorias.push(3);
      return { recurso, tipo, registro: r, estado, fin, vigencia, cumple, cubierto: cumple, categorias };
    });
    const variante = (r?: Registro) => r?.valores.razonSocial || r?.valores.tipoLicencia || r?.valores.tipoCertificado || "";
    const renovados = new Set(filas.filter(f => f.cumple).map(f => variante(f.registro)));
    for (const fila of filas) {
      fila.cubierto = renovados.has(variante(fila.registro));
      if (!fila.cumple && fila.cubierto) fila.categorias = fila.categorias.filter(i => i !== 0);
    }
    return filas;
  }));
  const disponibles = documentos.filter(d => d.registro);
  const resumen = proyectos.map(p => {
    const asociados = disponibles.filter(d => d.recurso.proyectos.includes(p.id));
    const cuenta = (nivel: Nivel, docs: typeof disponibles) => {
      const filas = docs.filter(d => d.tipo.nivel === nivel);
      return new Set(filas.filter(d => d.cumple).map(d => d.registro!.id)).size + " conformes de " + new Set(filas.map(d => d.registro!.id)).size + " registrados";
    };
    const parciales = asociados.filter(d => d.tipo.nivel === "Proyecto" && d.cumple);
    const conocidos = tipos.filter(t => t.nivel === "Proyecto" && visible(t.clave));
    const porcentaje = conocidos.length && fechaValida(fecha) ? Math.round(100 * new Set(parciales.map(d => d.tipo.clave)).size / conocidos.length) + "% parcial (proyecto)" : "No calculable";
    return [p.valores.codigo, p.nombre, p.valores.contratista, cuenta("Empresa", disponibles), cuenta("Proyecto", asociados), cuenta("Trabajador", asociados), porcentaje];
  });
  return { recursos, documentos, resumen, proyectos };
}
