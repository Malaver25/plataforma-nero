import type { Registro, Valores } from "../contexto/modulos-demo";
import { usuariosDemo } from "./usuarios";
import { finVigencia } from "../modulos/vigencia-documental";
import { tiposLicencia, documentosConductor } from "../modulos/conductores-contratistas";
import { tiposVehiculo } from "../modulos/vehiculos-contratistas";
import { idsDocumentosTrabajador } from "../modulos/trabajadores-contratistas";
import { estadosRespuesta } from "../modulos/comunicacion-contratistas";

/** Escenario exclusivo de norte. Cada llamada crea registros y archivos nuevos en memoria. */
export function crearContratistasDemo(ahora = new Date()): Registro[] {
  const registros: Registro[] = [];
  const aviso = "EJEMPLO FICTICIO AYTANA. No acredita evaluación real ni autorización de acceso.";
  const fecha = (dias: number) => {
    const d = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate() + dias));
    return d.toISOString().slice(0, 10);
  };
  const id = (tipo: string, n: number) => `norte-demo-contratistas-${tipo}-${n}`;
  function agregar(tipo: string, n: number, clave: string, nombre: string, estado: string, valores: Valores, archivos: File[] = []) {
    const registro: Registro = { id: id(tipo, n), empresaId: "norte", clave: "gosst-" + clave,
      nombre, estado, valores, archivos, archivado: false,
      historial: [{ fecha: fecha(-20) + "T12:00:00Z", accion: aviso }] };
    registros.push(registro);
    return registro;
  }
  function documento(clave: string, n: number, valores: Valores, caso: number, meses = 12, sinPlazo = false) {
    // Aprobado vigente, aprobado vencido, aprobado próximo, pendiente y observado.
    const estado = ["Aprobado", "Aprobado", "Aprobado", "Pendiente de evaluación", "Observado"][caso % 5];
    const inicio = fecha(caso % 5 === 1 ? -meses * 31 - 20 : caso % 5 === 2 ? -meses * 30 + 2 : -10);
    const codigo = `DEMO-${clave.replaceAll("/", "-")}-${n}`;
    const archivo = (sufijo: string) => new File([`${aviso}\n${codigo}\n${sufijo}\n`], `${codigo}-${sufijo}.txt`, { type: "text/plain", lastModified: Date.parse(fecha(-20) + "T12:00:00Z") });
    const archivos = [archivo("evidencia")];
    if (clave.endsWith("/iperc")) archivos.push(archivo("procedimiento"));
    const pago = clave.endsWith("/sctr") || clave.endsWith("/poliza-todo-riesgo");
    if (pago) archivos.push(archivo("pago"));
    return agregar(clave, n, clave, `Ejemplo ficticio · ${clave.split("/")[1]} ${n}`, estado, {
      codigo, fechaRegistro: fecha(-20) + "T12:00:00Z",
      fechaEvaluacion: estado === "Pendiente de evaluación" ? "" : fecha(-19) + "T12:00:00Z",
      observaciones: aviso, observacion: aviso, detalle: aviso,
      evidencias: "1", cantidadEvidencias: "1", auxiliares: "0", pagos: pago ? "1" : "0",
      ...(!sinPlazo ? { inicioVigencia: inicio, finVigencia: finVigencia(inicio, meses), meses: String(meses) } : {}),
      ...valores,
    }, archivos);
  }

  const nombres = [["Ana", "Torres"], ["Marco", "Ruiz"], ["Elena", "Díaz"], ["Lucía", "Soto"], ["Diego", "Vega"], ["Rosa", "Luna"], ["Pablo", "Ríos"], ["Sara", "León"], ["Hugo", "Paz"], ["Eva", "Sol"]];
  const personas = usuariosDemo.filter(u => u.empresaId === "norte");
  nombres.forEach(([nombre, apellidos], i) => {
    const persona = personas[i];
    agregar("trabajador", i, "trabajadores/registro", `${nombre} ${apellidos}`, i === 9 ? "Inactivo" : "Activo", {
      persona: persona?.id || "", nombre, apellidos, tipoDocumento: "Otros", numeroDocumento: `FICTICIO-${i + 1}`,
      puesto: persona?.puestoId || "operaciones-norte", nacimiento: `1990-01-${String(i + 1).padStart(2, "0")}`,
      prevencionista: i === 0 || i === 3 ? "Sí" : "No", altoRiesgo: i < 3 ? "Trabajos en altura" : "",
    });
  });
  ["Mantenimiento industrial", "Ampliación de almacén", "Proyecto sin asignaciones"].forEach((nombre, i) => {
    agregar("proyecto", i, "proyectos/proyectos", `DEMO · ${nombre}`, "En curso", {
      codigo: `DEMO-P-${i + 1}`, contratista: "Contratista Norte ficticia", descripcion: aviso,
      fechaInicio: fecha(-30), fechaFin: fecha(180),
      trabajadores: (i === 0 ? [0, 1, 2, 3, 4] : i === 1 ? [3, 5, 6, 7, 8] : []).map(n => id("trabajador", n)).join("|"),
      responsableSst: i === 1 ? "Lucía Soto" : "Ana Torres", telefonoSst: "", correoSst: i === 1 ? "lucia@example.com" : "ana@example.com",
    });
    if (i < 2) ["iperc", "plan-emergencia", "pets"].forEach((tipo, j) => documento("proyectos/" + tipo, i, { proyecto: id("proyecto", i) }, i + j, 12, true));
  });
  // Una ficha sin documentos permite revisar faltantes y estados vacíos.
  nombres.slice(0, 9).forEach((_, i) => idsDocumentosTrabajador.forEach((tipo, j) => {
    documento("trabajadores/" + tipo, i, { trabajadores: id("trabajador", i), ...(tipo === "capacitacion-alto-riesgo" ? { tipoCertificado: "Trabajo en altura — ejemplo ficticio" } : {}) }, (i + j) % 5, ["inducciones-sst", "capacitacion-alto-riesgo"].includes(tipo) ? 1 : 12, tipo === "hoja-vida");
  }));
  for (let i = 0; i < 3; i++) {
    agregar("conductor", i, "conductores/registro", "Conductor de demostración", "Registrado", { trabajador: id("trabajador", i), licencias: tiposLicencia[0] });
    documentosConductor.forEach((tipo, j) => documento("conductores/" + tipo, i, { conductor: id("conductor", i), tipoLicencia: tiposLicencia[0] }, i + j));
  }
  const documentosVehiculo = ["inspeccion-tecnica", "poliza-todo-riesgo", "soat", "propiedad", "operatividad", "programa-mantenimiento", "certificado-mantenimiento", "permiso-transporte", "circulacion-mtc"];
  for (let i = 0; i < 4; i++) {
    agregar("vehiculo", i, "vehiculos/registro", `Vehículo ficticio ${i + 1}`, "Registrado", { placa: `FICT-00${i + 1}`, tipo: tiposVehiculo[i], marca: "Marca ficticia", anio: String(ahora.getUTCFullYear() - 2), detalle: aviso, proyecto: id("proyecto", i % 2) });
    agregar("equipo", i, "equipos/inicio", `Equipo ficticio ${i + 1}`, "Registrado", { codigo: `DEMO-EQ-${i + 1}`, tipo: i % 2 ? "Herramienta" : "Equipo", descripcion: ["Generador ficticio", "Taladro ficticio", "Compresor ficticio", "Llave de torque ficticia"][i], anio: String(ahora.getUTCFullYear() - 1), proyecto: id("proyecto", i % 2) });
    documentosVehiculo.forEach((tipo, j) => documento("vehiculos/" + tipo, i, { vehiculo: id("vehiculo", i) }, i + j, tipo === "operatividad" ? 6 : 12));
    ["operatividad", "inspeccion"].forEach((tipo, j) => documento("equipos/" + tipo, i, { equipo: id("equipo", i) }, i + j, tipo === "operatividad" ? 6 : 12));
  }
  documento("documentos/clinica", 0, { razonSocial: "Clínica ficticia Norte (DEMO)" }, 0);
  agregar("comunicado", 0, "comunicacion/inicio", "DEMO · Jornada informativa", "Informativo", { tipo: "Informativo", detalle: aviso });
  estadosRespuesta.forEach((estado, i) => agregar("comunicado", i + 1, "comunicacion/inicio", `DEMO · Coordinación ${i + 1}`, estado, { tipo: "Requiere respuesta", detalle: aviso + " Estado precargado; no representa un envío real." }));
  return registros;
}
