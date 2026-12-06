"use client";
import { validarDiseno, validarRespuestas, procesoDisponible, validadorEtapa } from "@/modulos/formulario-digital";
import { moduloVerificado, puedeGestionar, validarFechasHoras } from "../modulos/gestion-verificada";

import { createContext, useContext, useCallback, useState, type ReactNode } from "react";
import { useDemo } from "./demostracion";
import { buscarSeccion, type Campo } from "@/modulos/catalogo";
import { stock, registroProtegido, transiciones, validarTransicion } from "@/modulos/flujos";
import { destinatariosDocumento } from "@/modulos/documentacion-personas";
import { claveConfiguracionPuestos, escalasRiesgoPuesto } from "@/modulos/configuracion-puestos";
import { catalogosDocumento, registrosInternosPersonas } from "@/modulos/personas-pendientes";
import { catalogoTrabajadores, claveTrabajador, edadTrabajador, ids, validarDocumentoTrabajador } from "@/modulos/trabajadores-contratistas";
import { claveClinica } from "@/modulos/clinica-contratista";
import { claveConductor } from "@/modulos/conductores-contratistas";
import { claveEquipo, codigoEquipo } from "@/modulos/equipos-contratistas";
import { claveVehiculo, placaNormalizada } from "@/modulos/vehiculos-contratistas";
import { fechaValida, finVigencia } from "@/modulos/vigencia-documental";
import { registrosIniciales } from "@/datos-demo/registros";
import type { ModulosDemo } from "@/almacenamiento/modelo-demo";

export type Valores = Record<string, string>;
export type Registro = {
  id: string; empresaId: string; clave: string; nombre: string; estado: string;
  valores: Valores; archivado: boolean; archivos: File[];
  historial: { fecha: string; accion: string }[];
  versiones?: { fecha: string; nombre: string; estado: string; valores: Valores; archivos: File[] }[];
};
export type Opcion = { id: string; nombre: string };
export type RevisionLocal = { id: string; empresaId: string; usuarioId: string; revisorId: string; fecha: string; nota: string };
type Contexto = {
  persistencia: ModulosDemo;
  restaurarPersistencia: (datos: ModulosDemo) => void;
  eliminarEstructura: (tipo: "usuarios" | "sedes" | "procesos" | "puestos", id: string) => string | undefined;
  motivoNoEliminar: (id: string) => string | undefined;
  eliminar: (id: string) => string | undefined;
  revisiones: RevisionLocal[];
  registrarRevision: (usuarioId: string, nota: string) => string | undefined;
  registros: Registro[]; configuraciones: Record<string, Valores>;
  opcionesCampo: (campo: Campo, valores?: Valores) => Opcion[];
  guardar: (clave: string, datos: { id?: string; nombre: string; estado: string; valores: Valores; archivos: File[] }) => { error?: string; id?: string };
  archivar: (id: string) => void;
  configurar: (clave: string, valores: Valores) => string | undefined;
  actuar: (id: string, estado: string, nota: string, actor: string) => string | undefined;
  nuevaVersion: (id: string) => string | undefined;
  clonarProyecto: (id: string, nombre: string, inicio: string) => { id?: string; error?: string };
};

const DatosModulos = createContext<Contexto | null>(null);
export function ProveedorModulosDemo({ children }: { children: ReactNode }) {
  const { empresaActual, usuarios, sedes, procesos, usuarioActual, puestos, eliminarEntidad } = useDemo();
  const [revisiones, setRevisiones] = useState<RevisionLocal[]>([]);
  const [registros, setRegistros] = useState<Registro[]>(registrosIniciales);
  const [configuraciones, setConfiguraciones] = useState<Record<string, Valores>>({});
  const restaurarPersistencia = useCallback((datos: ModulosDemo) => {
    setRegistros(datos.registros); setRevisiones(datos.revisiones); setConfiguraciones(datos.configuraciones);
  }, []);
  const deEmpresa = registros.filter((item) => item.empresaId === empresaActual);

  function opcionesCampo(campo: Campo, valores: Valores = {}): Opcion[] {
    if (campo.referencia === "trabajadores-compatibles") return catalogoTrabajadores(deEmpresa, usuarios, empresaActual).map(({ id, nombre }) => ({ id, nombre }));
    if (campo.referencia === "puestos") return (puestos || []).filter(p => p.empresaId === empresaActual).map(({ id, nombre }) => ({ id, nombre }));
    if (campo.referencia === "usuarios") return usuarios.filter((item) => item.empresaId === empresaActual).map(({ id, nombre }) => ({ id, nombre }));
    if (campo.referencia === "sedes") return sedes.filter((item) => item.empresaId === empresaActual).map(({ id, nombre }) => ({ id, nombre }));
    if (campo.referencia === "procesos") return procesos.filter((item) => item.empresaId === empresaActual && (!valores.sede || item.sedeId === valores.sede)).map(({ id, nombre }) => ({ id, nombre }));
    if (campo.referencia) return deEmpresa.filter((item) => item.clave === campo.referencia && (campo.id !== "hito" || !valores.proyecto || item.valores.proyecto === valores.proyecto) && (campo.referencia !== "organizacion/departamentos" || !valores.sede || item.valores.sede === valores.sede)).map((item) => ({ id: item.id, nombre: item.nombre + (item.archivado ? " (archivado)" : "") }));
    return (campo.opciones || []).map((nombre) => ({ id: nombre, nombre }));
  }

  function validar(clave: string, valores: Valores) {
    const seccion = buscarSeccion(clave);
    if (!seccion || seccion.propia) return "La sección no está disponible.";
    for (const campo of seccion.campos || []) {
      const valor = (valores[campo.id] || "").trim();
      if (campo.requerido && !valor) return "Completa: " + campo.etiqueta + ".";
      if (!valor) continue;
      if (valor.length > 5000) return campo.etiqueta + ": máximo 5000 caracteres.";
      if (campo.tipo === "numero" && (!Number.isFinite(Number(valor)) || (campo.minimo !== undefined && Number(valor) < campo.minimo) || (campo.maximo !== undefined && Number(valor) > campo.maximo))) return "Revisa el valor de " + campo.etiqueta + ".";
      if ((campo.referencia || campo.opciones) && (campo.multiple ? valor.split("|") : [valor]).some(v => !opcionesCampo(campo, valores).some(opcion => opcion.id === v))) return "Selecciona una opción válida en " + campo.etiqueta + ".";
      if (campo.tipo === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)) return "Revisa el correo electrónico.";
    }
    if (valores.fechaInicio && valores.fechaFin && valores.fechaFin < valores.fechaInicio) return "La fecha límite no puede ser anterior a la fecha de inicio.";
    if (valores.minimo && valores.maximo && Number(valores.minimo) > Number(valores.maximo)) return "El mínimo esperado no puede superar al máximo.";
  }

  function guardar(clave: string, datos: { id?: string; nombre: string; estado: string; valores: Valores; archivos: File[] }) {
    const seccion = buscarSeccion(clave);
    if (!seccion || seccion.modo || seccion.propia) return { error: "Esta sección no admite registros." };
    if (moduloVerificado(clave)) {
      if (!puedeGestionar(clave, usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual), puestos || [])) return { error: "No tienes permiso para modificar este apartado." };
      const ajustes = configuraciones[empresaActual + ":" + clave.split("/")[0] + "/configuracion"] || {};
      if (!datos.id) datos = { ...datos, valores: { ...Object.fromEntries((seccion.campos || []).filter(c => ajustes[c.id] !== undefined).map(c => [c.id, ajustes[c.id]])), ...datos.valores } };
      const problema = validarFechasHoras(datos.valores);
      if (problema) return { error: problema };
      for (const campo of seccion.campos || []) if (campo.multiple && datos.valores[campo.id]) {
        const ids = datos.valores[campo.id].split("|");
        if (new Set(ids).size !== ids.length) return { error: "No repitas referencias en " + campo.etiqueta + "." };
      }
      if (["auditorias/tipos", "infinity/categorias"].includes(clave) && deEmpresa.some(r => r.clave === clave && r.id !== datos.id && r.nombre.trim().toLocaleLowerCase() === datos.nombre.trim().toLocaleLowerCase())) return { error: "Ya existe un registro con ese nombre." };
    }
    if (clave === "denuncias/registro") {
      const ajustes = configuraciones[empresaActual + ":denuncias/configuracion"] || {};
      if (datos.valores.origen === "Canal público") {
        if (ajustes.anonimas === "no" && datos.valores.anonima === "si") return { error: "El canal no permite comunicaciones anónimas." };
        if (!datos.valores.hechos?.trim()) return { error: "Describe los hechos ficticios." };
        if (datos.valores.anonima !== "si" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.valores.contacto || "")) return { error: "Indica un correo de contacto ficticio válido." };
      }
      if (!datos.id && !datos.valores.fechaFin && ajustes.plazo) {
        const fecha = new Date(); fecha.setUTCDate(fecha.getUTCDate() + Number(ajustes.plazo));
        datos = { ...datos, valores: { ...datos.valores, fechaFin: fecha.toISOString().slice(0, 10) } };
      }
    }
    const actual = datos.id ? deEmpresa.find((item) => item.id === datos.id && item.clave === clave) : undefined;
    if (clave.startsWith("gosst-vehiculos/") || clave.startsWith("gosst-equipos/")) {
      const equipos = clave.startsWith("gosst-equipos/");
      const claveRegistro = equipos ? claveEquipo : claveVehiculo;
      const identificador = equipos ? "codigo" : "placa";
      const normalizar = equipos ? codigoEquipo : placaNormalizada;
      const vinculo = equipos ? "equipo" : "vehiculo";
      const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
      const permisos = puestos.find(p => p.id === usuario?.puestoId && p.empresaId === empresaActual)?.permisos;
      const permiso = permisos?.[clave] || permisos?.[equipos ? "gosst-equipos" : "gosst-vehiculos"];
      if (usuario?.rol !== "Administrador" && !(usuario?.rol === "Operador" && ["Edición", "Revisión", "Aprobación"].includes(permiso || ""))) return { error: "No tienes permiso para modificar este módulo." };
      if (clave === claveRegistro) {
        if (!normalizar(datos.valores[identificador] || "")) return { error: "Escribe el código o placa." };
        if (deEmpresa.some(r => r.clave === claveRegistro && r.id !== datos.id && normalizar(r.valores[identificador] || "") === normalizar(datos.valores[identificador] || ""))) return { error: "El código o placa ya está registrado en esta empresa." };
        if (!Number.isInteger(Number(datos.valores.anio)) || Number(datos.valores.anio) > new Date().getUTCFullYear()) return { error: "Revisa el año de fabricación." };
        const proyecto = deEmpresa.find(r => r.id === datos.valores.proyecto && r.clave === "gosst-proyectos/proyectos");
        if (!proyecto || (proyecto.archivado && actual?.valores.proyecto !== proyecto.id)) return { error: "Selecciona un proyecto activo de esta empresa." };
        datos = { ...datos, nombre: datos.valores[identificador].trim().toLocaleUpperCase(), valores: { ...datos.valores, [identificador]: datos.valores[identificador].trim().toLocaleUpperCase() } };
      } else {
        const vehiculo = deEmpresa.find(r => r.id === datos.valores[vinculo] && r.clave === claveRegistro && !r.archivado);
        if (!vehiculo) return { error: "Selecciona un registro de este módulo y empresa." };
        const meses = Number(datos.valores.meses), fin = finVigencia(datos.valores.inicioVigencia, meses);
        if (!fin || !fechaValida(datos.valores.finVigencia) || datos.valores.finVigencia < datos.valores.inicioVigencia || datos.valores.finVigencia > fin) return { error: "El vencimiento debe estar entre el inicio y el fin calculado de la vigencia." };
        const evidencia = Number(datos.valores.evidencias), pagos = Number(datos.valores.pagos || 0);
        if (!Number.isInteger(evidencia) || evidencia < 1 || !Number.isInteger(pagos) || pagos < 0 || evidencia + pagos !== datos.archivos.length) return { error: "Adjunta las evidencias requeridas." };
        if (clave.endsWith("/poliza-todo-riesgo") ? pagos < 1 : pagos !== 0) return { error: "Revisa el comprobante de pago de la póliza contra todo riesgo." };
        if (datos.estado !== "Pendiente de evaluación" || (actual && actual.estado !== "Pendiente de evaluación")) return { error: "El documento debe quedar pendiente de evaluación." };
        datos = { ...datos, nombre: seccion.titulo, valores: { ...datos.valores, codigo: actual?.valores.codigo || "DEMO-" + crypto.randomUUID().slice(0, 8), fechaRegistro: actual?.valores.fechaRegistro || new Date().toISOString(), fechaEvaluacion: "", observaciones: actual?.valores.observaciones || "" } };
      }
    }
    if (clave.startsWith("gosst-conductores/")) {
      const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
      const permisos = puestos.find(p => p.id === usuario?.puestoId && p.empresaId === empresaActual)?.permisos;
      const permiso = permisos?.[clave] || permisos?.["gosst-conductores"];
      if (usuario?.rol !== "Administrador" && !(usuario?.rol === "Operador" && ["Edición", "Revisión", "Aprobación"].includes(permiso || ""))) return { error: "No tienes permiso para modificar conductores." };
      if (clave === claveConductor) {
        if (deEmpresa.some(r => r.clave === clave && r.id !== datos.id && r.valores.trabajador === datos.valores.trabajador)) return { error: "El trabajador ya está registrado como conductor." };
        const documentos = deEmpresa.filter(r => r.clave.startsWith("gosst-conductores/") && r.valores.conductor === actual?.id && !!actual);
        if (documentos.length && actual?.valores.trabajador !== datos.valores.trabajador) return { error: "No se puede cambiar de trabajador con documentos asociados." };
        const licencias = ids(datos.valores.licencias);
        if (documentos.some(r => !licencias.includes(r.valores.tipoLicencia))) return { error: "No puedes retirar un tipo de licencia con documentos asociados." };
        datos = { ...datos, nombre: "Conductor de demostración", valores: { trabajador: datos.valores.trabajador, licencias: licencias.join("|") }, archivos: [] };
      } else {
        const conductor = deEmpresa.find(r => r.clave === claveConductor && r.id === datos.valores.conductor && !r.archivado);
        if (!conductor || !ids(conductor.valores.licencias).includes(datos.valores.tipoLicencia)) return { error: "Selecciona un conductor y uno de sus tipos de licencia registrados." };
        if (!fechaValida(datos.valores.inicioVigencia) || !fechaValida(datos.valores.finVigencia) || datos.valores.finVigencia < datos.valores.inicioVigencia || (!Number.isInteger(Number(datos.valores.meses)) || Number(datos.valores.meses) < 1 || Number(datos.valores.meses) > 1200)) return { error: "Revisa las fechas y la duración en meses." };
        if (!datos.archivos.length) return { error: "Adjunta la evidencia documental." };
        if (datos.estado !== "Pendiente de evaluación" || (actual && actual.estado !== "Pendiente de evaluación")) return { error: "El documento debe quedar pendiente de evaluación." };
        datos = { ...datos, nombre: seccion.titulo, valores: { ...datos.valores, codigo: actual?.valores.codigo || "DEMO-" + crypto.randomUUID().slice(0, 8), fechaRegistro: actual?.valores.fechaRegistro || new Date().toISOString(), fechaEvaluacion: "", observaciones: actual?.valores.observaciones || "" } };
      }
    }
    if (clave === claveClinica) {
      const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
      const permisos = puestos.find(p => p.id === usuario?.puestoId && p.empresaId === empresaActual)?.permisos;
      const nivel = permisos?.[clave] || permisos?.["gosst-documentos"];
      if (usuario?.rol !== "Administrador" && !(usuario?.rol === "Operador" && ["Edición", "Revisión", "Aprobación"].includes(nivel || ""))) return { error: "No tienes permiso para modificar certificados DIGESA." };
      if (!fechaValida(datos.valores.inicioVigencia) || datos.valores.meses !== "12" || datos.valores.finVigencia !== finVigencia(datos.valores.inicioVigencia, 12)) return { error: "La vigencia debe ser de un año con fin calculado." };
      if (datos.archivos.length !== 1) return { error: "Adjunta un certificado DIGESA." };
      if (datos.estado !== "Pendiente de evaluación" || (actual && actual.estado !== "Pendiente de evaluación")) return { error: "Este formulario solo permite certificados pendientes de evaluación." };
      const razonSocial = (datos.valores.razonSocial || "").trim();
      if (deEmpresa.some(r => r.clave === clave && r.id !== datos.id && r.valores.razonSocial?.trim().toLocaleLowerCase() === razonSocial.toLocaleLowerCase() && r.valores.inicioVigencia === datos.valores.inicioVigencia)) return { error: "Ya existe un certificado de esa clínica para el mismo inicio de vigencia." };
      datos = { ...datos, nombre: razonSocial, valores: { ...datos.valores, razonSocial, codigo: actual?.valores.codigo || "DEMO-" + crypto.randomUUID().slice(0, 8), fechaRegistro: actual?.valores.fechaRegistro || new Date().toISOString(), fechaEvaluacion: "", observaciones: actual?.valores.observaciones || "" } };
    }
    if (clave.startsWith("gosst-trabajadores/")) {
      const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
      const permiso = puestos.find(p => p.id === usuario?.puestoId && p.empresaId === empresaActual)?.permisos[clave] || puestos.find(p => p.id === usuario?.puestoId && p.empresaId === empresaActual)?.permisos["gosst-trabajadores"];
      if (usuario?.rol !== "Administrador" && !(usuario?.rol === "Operador" && ["Edición", "Revisión", "Aprobación"].includes(permiso || ""))) return { error: "No tienes permiso para modificar trabajadores." };
      if (clave === claveTrabajador) {
        const asignaciones = deEmpresa.filter(r => r.clave === "gosst-proyectos/proyectos" && ids(r.valores.trabajadores).some(id => id === actual?.id || id === datos.valores.persona));
        if (datos.valores.proyectos === undefined) datos = { ...datos, valores: { ...datos.valores, proyectos: asignaciones.map(r => r.id).join("|") } };
        if (actual?.valores.persona && actual.valores.persona !== datos.valores.persona) return { error: "No se puede cambiar el vínculo con Personas de un perfil existente." };
        const normal = (v = "") => v.trim().toLocaleUpperCase().replace(/\s/g, "");
        if (deEmpresa.some(r => r.clave === claveTrabajador && r.id !== datos.id && ((r.valores.tipoDocumento === datos.valores.tipoDocumento && normal(r.valores.numeroDocumento) === normal(datos.valores.numeroDocumento)) || (datos.valores.persona && r.valores.persona === datos.valores.persona)))) return { error: "Ya existe ese documento o un perfil vinculado a esa persona." };
        if (edadTrabajador(datos.valores.nacimiento, new Date().toISOString().slice(0, 10)) === "") return { error: "Revisa la fecha de nacimiento." };
        if (ids(datos.valores.proyectos).some(id => !deEmpresa.some(r => r.id === id && r.clave === "gosst-proyectos/proyectos" && (!r.archivado || asignaciones.some(a => a.id === r.id))))) return { error: "Selecciona proyectos activos de esta empresa." };
      } else {
        const problema = validarDocumentoTrabajador(clave.split("/")[1], datos.valores, datos.archivos);
        if (problema) return { error: problema };
        if (datos.estado !== "Pendiente de evaluación") return { error: "Los documentos se guardan pendientes de evaluación." };
        datos = { ...datos, valores: { ...datos.valores, trabajadores: ids(datos.valores.trabajadores).join("|"), codigo: actual?.valores.codigo || "DEMO-" + crypto.randomUUID().slice(0, 8), fechaRegistro: actual?.valores.fechaRegistro || new Date().toISOString(), fechaEvaluacion: "" } };
      }
    }
    if (clave.startsWith("gosst-proyectos/")) {
      const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
      const permiso = puestos.find(p => p.id === usuario?.puestoId && p.empresaId === empresaActual)?.permisos["gosst-proyectos"];
      if (usuario?.rol !== "Administrador" && !(usuario?.rol === "Operador" && ["Edición", "Revisión", "Aprobación"].includes(permiso || ""))) return { error: "No tienes permiso para modificar proyectos de contratistas." };
      if (clave === "gosst-proyectos/proyectos") {
        if (deEmpresa.some(r => r.clave === clave && r.id !== datos.id && r.valores.codigo?.trim().toLocaleLowerCase() === datos.valores.codigo?.trim().toLocaleLowerCase())) return { error: "El código del proyecto ya existe." };
        datos = { ...datos, valores: { ...datos.valores, trabajadores: [...new Set((datos.valores.trabajadores || "").split("|").filter(Boolean))].join("|") } };
      } else {
        if (!deEmpresa.some(r => r.id === datos.valores.proyecto && r.clave === "gosst-proyectos/proyectos" && !r.archivado)) return { error: "Selecciona un proyecto activo de esta empresa." };
        const evidencias = Number(datos.valores.cantidadEvidencias);
        if (!Number.isInteger(evidencias) || evidencias < 1 || evidencias > datos.archivos.length || (clave.endsWith("/iperc") && datos.archivos.length <= evidencias)) return { error: "Adjunta las evidencias requeridas y el procedimiento adicional para IPERC." };
        if (datos.estado !== "Pendiente de evaluación" || datos.valores.fechaEvaluacion) return { error: "El envío debe quedar pendiente de evaluación." };
      }
    }
    if (datos.id && !actual) return { error: "El registro no pertenece a esta empresa." };
    if (actual && registroProtegido(actual)) return { error: "El registro está formalizado. Utiliza su flujo de corrección o versiones." };
    if (clave === "personas/planes-documentales" || clave === "personas/documentacion") {
      for (const [catalogo, { campo }] of Object.entries(catalogosDocumento)) {
        if ((clave.endsWith("planes-documentales")) !== (catalogo === "tipos-planes")) continue;
        const id = datos.valores[campo + "Catalogo"];
        const opcion = deEmpresa.find(r => r.id === id && r.clave === "personas/" + catalogo);
        const historico = actual && actual.valores[campo + "Catalogo"] === id && actual.valores[campo] === datos.valores[campo];
        if ((id && (!opcion || (opcion.archivado && !historico))) || (!id && datos.valores[campo] && !historico)) return { error: "Selecciona un valor activo del catálogo de " + campo + "." };
        if (opcion && !opcion.archivado) datos = { ...datos, valores: { ...datos.valores, [campo]: opcion.nombre } };
      }
    }
    if (registrosInternosPersonas.some(s => clave === "personas/" + s.id)) {
      if (deEmpresa.some(r => r.clave === clave && r.id !== datos.id && r.nombre.trim().toLocaleLowerCase() === datos.nombre.trim().toLocaleLowerCase())) return { error: "Ya existe un registro con ese nombre (también se comprueban los desactivados)." };
      for (const campo of seccion.campos || []) if (campo.referencia?.startsWith("personas/")) {
        const id = datos.valores[campo.id];
        if (id && deEmpresa.some(r => r.id === id && r.archivado) && actual?.valores[campo.id] !== id) return { error: "Selecciona una referencia activa." };
      }
    }
    if (clave === "personas/documentacion") {
      const destinatarios = destinatariosDocumento(datos.valores);
      if (!destinatarios.length) return { error: "Selecciona al menos un destinatario." };
      datos = { ...datos, valores: { ...datos.valores, persona: destinatarios.join("|") } };
    }
    if (transiciones[clave] && datos.estado !== (actual?.estado || seccion.estados?.[0])) return { error: "Utiliza las acciones del detalle para avanzar en este flujo." };
    if (clave === "documentos/controlados" && actual && actual.estado !== "Borrador") return { error: "Devuelve el documento a borrador o crea una nueva versión antes de editarlo." };
    if (datos.valores.padre) {
      let padre: Registro | undefined = deEmpresa.find(r => r.id === datos.valores.padre);
      if (clave === "organizacion/departamentos" && padre?.valores.sede !== datos.valores.sede) return { error: "El departamento superior debe pertenecer a la misma sede." };
      const vistos = new Set<string>();
      while (padre) {
        if (padre.id === datos.id || vistos.has(padre.id)) return { error: "La jerarquía no puede contener ciclos." };
        vistos.add(padre.id); padre = deEmpresa.find(r => r.id === padre?.valores.padre);
      }
    }
    if (clave === "organizacion/departamentos" && actual && actual.valores.sede !== datos.valores.sede && deEmpresa.some(r => r.clave === clave && r.valores.padre === actual.id)) return { error: "Reasigna los subdepartamentos antes de cambiar de sede." };
    if (clave === "proyectos/hitos" && actual && actual.valores.proyecto !== datos.valores.proyecto && deEmpresa.some(r => r.valores.hito === actual.id)) return { error: "El hito tiene tareas vinculadas. Reasígnalas antes de cambiar de proyecto." };
    if (["objetivos/mediciones", "indicadores/mediciones"].includes(clave) && datos.valores.periodo && datos.valores.fecha < datos.valores.periodo) return { error: "La medición no puede ser anterior al periodo que cubre." };
    if (clave === "equipamientos/intervenciones" && Boolean(datos.valores.calibracion) === Boolean(datos.valores.mantenimiento)) return { error: "Vincula exactamente una calibración o un mantenimiento." };
    if (clave === "auditorias/resultados" && datos.estado === "Aprobado" && (!datos.valores.conclusiones?.trim() || !datos.archivos.length)) return { error: "Añade conclusiones y el informe adjunto antes de aprobar el resultado." };
    if (["riesgos/registro"].includes(clave) && ["probabilidad", "impacto", "probabilidadResidual", "impactoResidual"].some(c => datos.valores[c] && !Number.isInteger(Number(datos.valores[c])))) return { error: "Las escalas de riesgo usan números enteros de 1 a 5." };
    if (clave === "riesgos/controles" && ["aplicacion", "ejecucion", "responsabilidad", "prevencion", "documentacion"].some(c => datos.valores[c] && !Number.isInteger(Number(datos.valores[c])))) return { error: "Los factores de protección deben ser enteros de 1 a 5." };
    if (!datos.nombre.trim()) return { error: "Escribe un nombre para el registro." };
    if (!seccion.estados?.includes(datos.estado)) return { error: "Selecciona un estado válido." };
    const error = validar(clave, datos.valores);
    if (error) return { error };
    if (datos.archivos.length > 5 || datos.archivos.some((archivo) => archivo.size > 10 * 1024 * 1024)) return { error: "Adjunta hasta 5 archivos de un máximo de 10 MB cada uno." };
    if (clave === "infinity/procesos") {
      const problema = validarDiseno(datos.valores);
      if (problema) return { error: problema };
    }
    if (clave === "infinity/solicitudes") {
      const proceso = deEmpresa.find(r => r.id === datos.valores.procesoDigital && r.clave === "infinity/procesos");
      if (!proceso || (!actual && !procesoDisponible(proceso, new Date().toISOString().slice(0, 10)))) return { error: "El proceso no está disponible para ejecución interna." };
      if (actual && (actual.valores.procesoDigital !== datos.valores.procesoDigital || (actual.valores.respuestas !== datos.valores.respuestas && (proceso.valores.edicion !== "si" || actual.estado !== "Borrador")))) return { error: "Solo se pueden editar respuestas en borrador si el proceso lo permite; no se puede cambiar su proceso." };
      const problema = validarRespuestas(proceso, datos.valores.respuestas || "");
      if (problema) return { error: problema };
    }
    if (clave === "infinity/movimientos") {
      if (actual && actual.valores.producto !== datos.valores.producto) return { error: "No se puede cambiar el producto de un movimiento; registra una corrección." };
      const producto = deEmpresa.find(r => r.id === datos.valores.producto);
      if (!producto || producto.archivado) return { error: "Selecciona un producto activo." };
      const saldo = stock(producto, deEmpresa.filter(r => r.id !== datos.id)) + (datos.valores.tipo === "Salida" ? -1 : 1) * Number(datos.valores.cantidad);
      if (saldo < 0) return { error: "La salida supera las existencias disponibles." };
    }
    if (clave === "infinity/inventario" && actual && stock({ ...actual, valores: datos.valores }, deEmpresa) < 0) return { error: "La cantidad inicial dejaría un saldo negativo." };
    const registro: Registro = {
      id: actual?.id || crypto.randomUUID(), empresaId: empresaActual, clave,
      nombre: datos.nombre.trim(), estado: datos.estado, valores: { ...datos.valores },
      archivado: actual?.archivado || false, archivos: datos.archivos,
      historial: [...(actual?.historial || []), { fecha: new Date().toISOString(), accion: actual ? "Registro editado en demo" : "Registro creado en demo" }],
      versiones: actual ? [...(actual.versiones || []), { fecha: new Date().toISOString(), nombre: actual.nombre, estado: actual.estado, valores: { ...actual.valores }, archivos: [...actual.archivos] }] : [],
    };
    const proyectosSolicitados = ids(registro.valores.proyectos);
    if (clave === claveTrabajador) delete registro.valores.proyectos;
    setRegistros((actuales) => {
      const siguientes = actual ? actuales.map((item) => item.id === registro.id ? registro : item) : [...actuales, registro];
      if (clave !== claveTrabajador) return siguientes;
      // Una sola fuente para asignaciones: la lista del proyecto, nunca copias en el perfil.
      return siguientes.map(item => {
        if (item.empresaId !== empresaActual || item.clave !== "gosst-proyectos/proyectos") return item;
        const anteriores = ids(item.valores.trabajadores);
        const resto = anteriores.filter(id => id !== registro.id && id !== registro.valores.persona);
        const asignar = proyectosSolicitados.includes(item.id);
        const trabajadores = [...resto, ...(asignar ? [registro.id] : [])].join("|");
        return trabajadores === (item.valores.trabajadores || "") ? item : { ...item, valores: { ...item.valores, trabajadores }, historial: [...item.historial, { fecha: new Date().toISOString(), accion: "Asignación actualizada desde el perfil del trabajador" }] };
      });
    });
    return { id: registro.id };
  }

  function eliminarEstructura(tipo: "usuarios" | "sedes" | "procesos" | "puestos", id: string) {
    const contiene = (valor: unknown): boolean => typeof valor === "string" ? valor.split("|").includes(id) : !!valor && typeof valor === "object" && Object.values(valor).some(contiene);
    if (deEmpresa.some(r => contiene(r.valores) || contiene(r.versiones)) || revisiones.some(r => r.empresaId === empresaActual && contiene(r)) || Object.entries(configuraciones).some(([k,v]) => k.startsWith(empresaActual + ":") && contiene(v))) return "El registro tiene documentos, configuraciones o actividad vinculados. No se puede eliminar.";
    return eliminarEntidad(tipo, id).error;
  }
  function motivoNoEliminar(id: string) {
    const usuario = usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual);
    if (usuario?.rol !== "Administrador") return "Solo el administrador de esta empresa puede eliminar registros.";
    const registro = deEmpresa.find(r => r.id === id);
    if (!registro) return "Registro no disponible en esta empresa.";
    if (registroProtegido(registro)) return "Este registro debe conservarse; utiliza su flujo de corrección o versiones.";
    const contiene = (valor: unknown): boolean => typeof valor === "string" ? valor.split("|").includes(id) : !!valor && typeof valor === "object" && Object.values(valor).some(contiene);
    if (usuarios.some(u => u.empresaId === empresaActual && (contiene(u) || Object.keys(u.camposAdicionales || {}).includes(id))) || (puestos || []).some(p => p.empresaId === empresaActual && contiene(p))) return "El registro está vinculado a usuarios o puestos de esta empresa.";
    const dependiente = deEmpresa.find(r => r.id !== id && (contiene(r.valores) || contiene(r.versiones)));
    if (dependiente) return `No se puede eliminar: «${dependiente.nombre}» conserva una referencia a este registro, incluso si está archivado.`;
    if (Object.entries(configuraciones).some(([k,v]) => k.startsWith(empresaActual + ":") && contiene(v))) return "Este registro se utiliza en la configuración de la empresa.";
  }
  function eliminar(id: string) {
    const motivo = motivoNoEliminar(id);
    if (motivo) return motivo;
    setRegistros(actuales => actuales.filter(r => !(r.id === id && r.empresaId === empresaActual)));
  }
  function archivar(id: string) {
    const registro = deEmpresa.find(r => r.id === id);
    if (registro && moduloVerificado(registro.clave) && !puedeGestionar(registro.clave, usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual), puestos || [])) return;
    // Los movimientos se conservan: las correcciones se registran con un movimiento inverso.
    if (deEmpresa.some(r => r.id === id && r.clave === "infinity/movimientos")) return;
    setRegistros((actuales) => actuales.map((item) => item.id === id && item.empresaId === empresaActual ? {
      ...item, archivado: !item.archivado,
      historial: [...item.historial, { fecha: new Date().toISOString(), accion: item.archivado ? "Restaurado en demo" : "Archivado en demo" }],
    } : item));
  }
  function registrarRevision(usuarioId: string, nota: string) {
    if (!usuarios.some(u => u.id === usuarioId && u.empresaId === empresaActual)) return "Usuario no disponible en esta empresa.";
    if (!nota.trim() || nota.length > 5000) return "Escribe una observación de hasta 5000 caracteres.";
    setRevisiones(actuales => [...actuales, { id: crypto.randomUUID(), empresaId: empresaActual, usuarioId, revisorId: usuarioActual, fecha: new Date().toISOString(), nota: nota.trim() }]);
  }
  function configurar(clave: string, valores: Valores) {
    if (moduloVerificado(clave) && !puedeGestionar(clave, usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual), puestos || [])) return "No tienes permiso para configurar este apartado.";
    if (buscarSeccion(clave)?.modo !== "configuracion") return "Configuración no disponible.";
    if (clave === claveConfiguracionPuestos && valores.nivelesRiesgo) {
      // Una única escala efectiva; la clave anterior se mantiene sincronizada.
      valores = { ...valores, riesgoPuesto: valores.nivelesRiesgo === "5" ? escalasRiesgoPuesto[5].join(", ") : "Bajo, Medio, Alto" };
    }
    const error = validar(clave, valores);
    if (error) return error;
    setConfiguraciones((actuales) => ({ ...actuales, [empresaActual + ":" + clave]: { ...valores } }));
  }

  function actuar(id: string, estado: string, nota: string, actor: string) {
    const registro = deEmpresa.find(r => r.id === id && !r.archivado);
    if (!registro) return "Registro no disponible.";
    if (moduloVerificado(registro.clave) && !puedeGestionar(registro.clave, usuarios.find(u => u.id === usuarioActual && u.empresaId === empresaActual), puestos || [])) return "No tienes permiso para modificar este apartado.";
    const error = validarTransicion(registro, estado, deEmpresa);
    if (error) return error;
    if (!nota.trim()) return "Escribe el motivo o resultado de la revisión.";
    const persona = usuarios.find(u => u.empresaId === empresaActual && u.id === actor);
    if (!persona) return "Selecciona al participante de la simulación.";
    let esperado = "";
    if (registro.clave === "documentos/controlados") {
      esperado = registro.estado === "En revisión" ? registro.valores.revisor : registro.estado === "Pendiente de aprobación" ? registro.valores.aprobador : "";
      if (estado === "En revisión" && !registro.archivos.length) return "Adjunta el documento antes de enviarlo a revisión.";
    }
    if (registro.clave === "infinity/solicitudes") {
      if (actor !== usuarioActual) return "Utiliza el usuario activo para esta acción.";
      esperado = validadorEtapa(registro, deEmpresa);
      if (["Pendiente de validación", "Segunda validación", "Tercera validación"].includes(registro.estado) && !esperado) return "Falta el validador de esta etapa. Configura el proceso antes de continuar.";
    }
    if (esperado && esperado !== actor) return "Selecciona al responsable asignado para esta etapa.";
    setRegistros(actuales => actuales.map(r => r.id === id && r.empresaId === empresaActual ? { ...r, estado, historial: [...r.historial, { fecha: new Date().toISOString(), accion: `${persona.nombre}: ${r.estado} → ${estado}. ${nota.trim()}` }] } : r));
  }
  function nuevaVersion(id: string) {
    const r = deEmpresa.find(x => x.id === id && !x.archivado);
    if (!r || r.clave !== "documentos/controlados" || !["Aprobado", "Obsoleto"].includes(r.estado)) return "Solo se puede versionar un documento aprobado u obsoleto.";
    const version = String((Number.parseInt(r.valores.version) || 1) + 1) + ".0";
    setRegistros(actuales => actuales.map(item => item.id === id ? { ...item, estado: "Borrador", valores: { ...item.valores, version }, versiones: [...(item.versiones || []), { fecha: new Date().toISOString(), nombre: item.nombre, estado: item.estado, valores: { ...item.valores }, archivos: [...item.archivos] }], historial: [...item.historial, { fecha: new Date().toISOString(), accion: `Nueva versión ${version} creada por ${usuarioActual}` }] } : item));
  }

  function clonarProyecto(id: string, nombre: string, inicio: string) {
    const original = deEmpresa.find(r => r.id === id && r.clave === "proyectos/registro" && !r.archivado);
    if (!original || !nombre.trim() || !inicio) return { error: "Selecciona proyecto, nombre y fecha de inicio." };
    const hijos = deEmpresa.filter(r => !r.archivado && ["proyectos/hitos", "proyectos/tareas"].includes(r.clave) && r.valores.proyecto === id);
    const mapa = new Map([original, ...hijos].map(r => [r.id, crypto.randomUUID()]));
    const desplazamiento = Date.parse(inicio) - Date.parse(original.valores.fechaInicio || inicio);
    if (!Number.isFinite(desplazamiento)) return { error: "Revisa las fechas de la plantilla." };
    const copias = [original, ...hijos].map(r => {
      const valores = { ...r.valores };
      for (const campo of ["fechaInicio", "fechaFin"]) if (valores[campo]) valores[campo] = new Date(Date.parse(valores[campo]) + desplazamiento).toISOString().slice(0, 10);
      if (r.id === id) { valores.fechaInicio = inicio; valores.costeReal = "0"; } else valores.proyecto = mapa.get(id)!;
      if (valores.hito) valores.hito = mapa.get(valores.hito) || "";
      if (r.clave === "proyectos/tareas") valores.avance = "0";
      return { ...r, id: mapa.get(r.id)!, nombre: r.id === id ? nombre.trim() : r.nombre, estado: r.id === id ? "Pendiente de inicio" : "Pendiente", valores, versiones: [], archivos: [], historial: [{ fecha: new Date().toISOString(), accion: "Creado desde plantilla de proyecto" }] };
    });
    setRegistros(actuales => [...actuales, ...copias]);
    return { id: mapa.get(id) };
  }

  return <DatosModulos.Provider value={{ persistencia: { registros, revisiones, configuraciones }, restaurarPersistencia, eliminarEstructura, eliminar, motivoNoEliminar, revisiones: revisiones.filter(r => r.empresaId === empresaActual), registrarRevision, registros: deEmpresa, configuraciones, opcionesCampo, guardar, archivar, configurar, actuar, nuevaVersion, clonarProyecto }}>{children}</DatosModulos.Provider>;
}
export function useModulosDemo() {
  const contexto = useContext(DatosModulos);
  if (!contexto) throw new Error("Falta ProveedorModulosDemo.");
  return contexto;
}
