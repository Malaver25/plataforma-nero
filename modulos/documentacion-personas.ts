// Compatibilidad: persona contiene un ID antiguo o varios IDs separados por |.
export function destinatariosDocumento(valores: Record<string, string>) {
  return [...new Set((valores.persona || "").split("|").map(id => id.trim()).filter(Boolean))];
}
