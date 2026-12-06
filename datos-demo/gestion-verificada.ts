import type { Registro } from "../contexto/modulos-demo";

// Complementa exclusivamente una nueva semilla de Norte, nunca una instantánea persistida.
export function completarGestionDemo(registros: Registro[]) {
  const hoy = new Date().toISOString().slice(0, 10);
  const fecha = (dias: number) => { const d = new Date(hoy + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + dias); return d.toISOString().slice(0, 10); };
  const plan = registros.find(r => r.empresaId === "norte" && r.clave === "auditorias/planificacion");
  const proceso = registros.find(r => r.empresaId === "norte" && r.clave === "infinity/procesos");
  const producto = registros.find(r => r.empresaId === "norte" && r.clave === "infinity/inventario");
  const agregar = (id: string, clave: string, nombre: string, estado: string, valores: Record<string, string>, archivos: File[] = []) => {
    registros.push({ id, clave, nombre: nombre + " · ficticio", estado, valores, archivos, empresaId: "norte", archivado: false, historial: [{ fecha: new Date().toISOString(), accion: "Ejemplo ficticio inicial; no representa una operación real." }] });
  };
  if (plan) {
    plan.valores = { ...plan.valores, fechaInicio: fecha(-7), fechaFin: fecha(60), frecuencia: "Mensual", horaInicio: "09:00", horaFin: "10:00" };
    agregar("norte-demo-auditoria-resultado", "auditorias/resultados", "Informe de prueba", "Aprobado", { auditoria: plan.id, periodo: fecha(-7), fecha: fecha(-6), conclusiones: "Resultado ficticio para comprobar el calendario." }, [new File(["INFORME FICTICIO. Sin validez operativa."], "informe-demo.txt", { type: "text/plain" })]);
  }
  if (proceso) {
    proceso.estado = "Preparado";
    proceso.valores = { ...proceso.valores, destino: "Personal interno", fechaInicio: fecha(-7), fechaFin: fecha(60), validador: "admin-norte", segundoValidador: "admin-norte", tercerValidador: "admin-norte", edicion: "si", campos: "Motivo de la solicitud", diseno: JSON.stringify([{ id: "motivo-demo", titulo: "Motivo de la solicitud", tipo: "texto", requerida: true, opciones: "", depende: "", respuesta: "" }]) };
    agregar("norte-demo-solicitud", "infinity/solicitudes", "Solicitud de ejemplo", "Pendiente de validación", { procesoDigital: proceso.id, responsable: "admin-norte", respuestas: JSON.stringify([{ id: "motivo-demo", pregunta: "Motivo de la solicitud", respuesta: "Prueba ficticia del circuito" }]), descripcion: "Prueba ficticia del circuito" });
  }
  if (producto) {
    agregar("norte-demo-categoria", "infinity/categorias", "Material demo", "Activa", {});
    producto.valores = { ...producto.valores, categoria: "norte-demo-categoria", cantidad: "10", minimo: "3", unidad: "unidad", precio: "5" };
    agregar("norte-demo-movimiento", "infinity/movimientos", "Salida de prueba", "Registrado", { producto: producto.id, tipo: "Salida", cantidad: "2", fecha: hoy, responsable: "admin-norte" });
  }
  agregar("norte-demo-denuncia", "denuncias/registro", "Comunicación ética de ejemplo", "En investigación", { origen: "Registro manual", categoria: "Ética", anonima: "si", hechos: "Caso enteramente ficticio para validar relaciones.", responsable: "admin-norte", fechaFin: fecha(10), codigoSeguimiento: "DEMO-NORTE-FICTICIO", respuestaPublica: "Recibido en la demostración." });
  agregar("norte-demo-investigacion", "denuncias/investigaciones", "Revisión del caso de ejemplo", "Abierta", { caso: "norte-demo-denuncia", responsable: "admin-norte", fechaInicio: hoy, fechaFin: fecha(7), descripcion: "Investigación ficticia sin datos personales reales." });
  return registros;
}
