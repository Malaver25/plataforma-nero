import { existsSync } from 'node:fs';
import { leerConfiguracion } from './config.js';
import { crearCliente } from './db.js';
import { crearApp } from './app.js';
import { registrar } from './http/logs.js';

async function iniciar() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const config = leerConfiguracion();
  const db = crearCliente(config.APP_DATABASE_URL);
  await db.$connect();
  const app = crearApp(config, db);
  const server = app.listen(config.PORT, config.HOST, () => registrar({ evento: 'servidor_iniciado' }));
  let cerrando = false;
  const cerrar = (codigo = 0) => {
    if (cerrando) return; cerrando = true;
    registrar({ evento: 'servidor_cerrando' });
    const timer = setTimeout(() => { server.closeAllConnections(); void db.$disconnect().finally(() => process.exit(1)); }, 10000);
    timer.unref();
    server.close(() => { void db.$disconnect().then(() => { clearTimeout(timer); process.exitCode = codigo; }).catch(() => { process.exitCode = 1; }); });
  };
  process.once('SIGINT', () => cerrar()); process.once('SIGTERM', () => cerrar());
  server.once('error', () => { registrar({ evento: 'servidor_error' }); cerrar(1); });
}
iniciar().catch(() => { registrar({ evento: 'inicio_fallido' }); process.exitCode = 1; });
