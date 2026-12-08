export type EventoLog = { evento: string; requestId?: string; metodo?: string; estado?: number; duracionMs?: number };
// Lista permitida: nunca incluir cuerpos, URLs, cookies, errores crudos ni configuración.
export function registrar(event: EventoLog) { process.stdout.write(JSON.stringify({ fecha: new Date().toISOString(), ...event }) + '\n'); }
