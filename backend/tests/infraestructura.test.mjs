import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { crearApp } from '../dist/app.js';
import { leerConfiguracion } from '../dist/config.js';
import { crearCliente } from '../dist/db.js';
import { cargarEntorno, validarBaseLocal } from '../scripts/local-url.mjs';
cargarEntorno();
test('infraestructura HTTP y Prisma con rol app local', async () => {
  const url = validarBaseLocal(process.env.TEST_APP_DATABASE_URL, true);
  const config = leerConfiguracion({ APP_DATABASE_URL: url, NODE_ENV: 'test' });
  assert.throws(() => leerConfiguracion({ APP_DATABASE_URL: process.env.TEST_DATABASE_URL }));
  assert.throws(() => leerConfiguracion({ APP_DATABASE_URL: url, CORS_ORIGINS: '*' }));
  const db = crearCliente(url);
  const server = crearApp(config, db).listen(0, '127.0.0.1'); await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  try {
    const health = await fetch(`${base}/health`);
    assert.equal(health.status, 200); assert.equal(health.headers.get('x-powered-by'), null);
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal((await fetch(`${base}/readiness`)).status, 200);
    assert.equal((await fetch(`${base}/health`, { headers: { Origin: 'https://ajeno.invalid' } })).status, 403);
    assert.equal((await fetch(`${base}/no-existe`)).status, 404);
    assert.equal((await fetch(`${base}/no-existe`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' })).status, 400);
    assert.equal((await fetch(`${base}/no-existe`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ grande: 'x'.repeat(18000) }) })).status, 413);
    assert.equal((await db.$queryRaw`SELECT current_setting('TimeZone') AS zona`)[0].zona, 'UTC');
  } finally { await new Promise(resolve => server.close(resolve)); await db.$disconnect(); }
});
test('readiness devuelve 503 ante fallo de base sin exponer errores', async () => {
  const config = leerConfiguracion({ APP_DATABASE_URL: validarBaseLocal(process.env.TEST_APP_DATABASE_URL, true) });
  const server = crearApp(config, { $queryRaw: async () => { throw new Error('detalle-interno-no-publicar'); } }).listen(0, '127.0.0.1'); await once(server, 'listening');
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/readiness`);
    assert.equal(response.status, 503); assert.ok(!(await response.text()).includes('detalle-interno'));
  } finally { await new Promise(resolve => server.close(resolve)); }
});
test('OpenAPI contiene las rutas y operaciones autorizadas con referencias locales válidas', () => {
  const document = JSON.parse(readFileSync('openapi.json', 'utf8'));
  assert.equal(document.openapi, '3.1.0'); assert.equal(Object.keys(document.paths).length, 46);
  assert.equal(document.paths['/organizacion/personalizacion/inicio'].get.operationId, 'visibilidadInicio');
  assert.equal(document.paths['/organizacion/personalizacion/editar'].post.operationId, 'editarPersonalizacion');
  assert.equal(document.paths['/organizacion/normas'].get.operationId, 'listarNormas');
  assert.equal(document.paths['/organizacion/normas/{id}/editar'].post.operationId, 'editarNorma');
  assert.equal(document.paths['/organizacion/activos/opciones'].get.operationId, 'opcionesActivo');
  assert.equal(document.paths['/organizacion/activos/{id}/eliminar'].post.operationId, 'archivarActivo');
  assert.equal(document.paths['/organizacion/departamentos/opciones'].get.operationId, 'opcionesDepartamento');
  assert.equal(document.paths['/organizacion/departamentos/{id}/eliminar'].post.operationId, 'archivarDepartamento');
  assert.equal(document.paths['/organizacion/procesos'].post.operationId, 'crearProceso');
  assert.equal(document.paths['/organizacion/procesos/{id}/eliminar'].post.operationId, 'archivarProceso');
  assert.equal(document.paths['/organizacion/sedes'].post.operationId, 'crearSede');
  assert.equal(document.paths['/organizacion/sedes/{id}/eliminar'].post.operationId, 'archivarSede');
  assert.equal(document.paths['/organizacion'].get.operationId, 'consultarOrganizacion');
  assert.equal(document.paths['/organizacion/editar'].post.operationId, 'editarOrganizacion');
  assert.equal(document.paths['/invitaciones/consultar'].post.operationId, 'consultarInvitacionInicial');
  assert.equal(Object.values(document.paths).flatMap(path => Object.keys(path).filter(key => ['get','post','put','patch','delete'].includes(key))).length, 52);
  function revisar(value) {
    if (!value || typeof value !== 'object') return;
    if (value.$ref) assert.ok(value.$ref.slice(2).split('/').reduce((node, key) => node?.[key], document), value.$ref);
    for (const child of Object.values(value)) revisar(child);
  }
  revisar(document);
});
test('server cierra HTTP y Prisma al recibir SIGTERM', { timeout: 15000 }, async () => {
  const reserva = createServer().listen(0, '127.0.0.1'); await once(reserva, 'listening');
  const port = reserva.address().port; await new Promise(resolve => reserva.close(resolve));
  const child = spawn(process.execPath, ['--input-type=module', '-e', "process.on('message',()=>process.emit('SIGTERM')); await import('./dist/server.js');"], {
    cwd: process.cwd(), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    env: { ...process.env, APP_DATABASE_URL: validarBaseLocal(process.env.TEST_APP_DATABASE_URL, true), NODE_ENV: 'test', PORT: String(port), HOST: '127.0.0.1' },
  });
  let logs = ''; child.stdout.on('data', data => { logs += data.toString(); });
  child.stderr.resume(); // No volcar mensajes internos de arranque al reporte.
  const exited = once(child, 'exit');
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('No inició el servidor')), 8000);
      child.stdout.on('data', () => { if (logs.includes('servidor_iniciado')) { clearTimeout(timer); resolve(); } });
      child.once('exit', () => { clearTimeout(timer); reject(new Error('Servidor terminó antes de iniciar')); });
    });
    assert.equal((await fetch(`http://127.0.0.1:${port}/api/v1/readiness`)).status, 200);
    child.send('cerrar', () => child.disconnect()); const [code] = await exited; assert.equal(code, 0);
    assert.ok(logs.includes('servidor_cerrando'));
    assert.ok(!logs.includes(process.env.TEST_APP_DATABASE_URL));
  } finally { if (child.exitCode === null) child.kill(); }
});
