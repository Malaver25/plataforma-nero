import { existsSync } from 'node:fs';

export function cargarEntorno() {
  if (existsSync('.env')) process.loadEnvFile('.env');
}

export function validarBaseLocal(valor, prueba = false) {
  let url;
  try { url = new URL(valor); } catch { throw new Error('Falta una URL PostgreSQL local válida.'); }
  const bases = prueba ? ['aytana_test'] : ['aytana_dev', 'aytana_test'];
  if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      !bases.includes(url.pathname.slice(1)) || url.hash ||
      [...url.searchParams].some(([k, v]) => k !== 'schema' || v !== 'public')) {
    throw new Error('Solo se permiten bases locales aytana_dev/aytana_test, sin parámetros de conexión alternativos.');
  }
  return url.toString();
}
