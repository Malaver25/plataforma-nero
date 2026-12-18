const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { randomBytes } = require('node:crypto');

const codigo = ts.transpileModule(readFileSync('api/cliente.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
function cliente({ modo = 'api', url = 'http://localhost:4000/api/v1', status = 200, fallo = false, codigoError } = {}) {
  const llamadas = [], eventos = [];
  const contexto = { exports: {}, URL, Event, AbortController, process: { env: { NEXT_PUBLIC_AYTANA_MODE: modo, NEXT_PUBLIC_AYTANA_API_URL: url } },
    window: { location: { hostname: 'localhost', protocol: 'http:' }, dispatchEvent: e => eventos.push(e.type) },
    fetch: async (ruta, opciones) => {
      llamadas.push({ ruta, opciones });
      if (fallo) throw new TypeError('Fallo de red');
      return { headers: new Headers({ 'Retry-After': '1' }), ok: status < 400, status, json: async () => codigoError ? { error: { codigo: codigoError } } : ({ data: { usuario: { ambito: 'global' } } }) };
    },
  };
  if (modo === null) delete contexto.process.env.NEXT_PUBLIC_AYTANA_MODE;
  vm.runInNewContext(codigo, contexto);
  return { ...contexto.exports, llamadas, eventos };
}
test('demo predeterminado y configuración inválida no invocan API ni recurren a datos demo', async () => {
  const defecto = cliente({ modo: null });
  assert.equal(defecto.modo, 'demo');
  await assert.rejects(defecto.api.sesion());
  assert.equal(defecto.llamadas.length, 0);
  for (const opciones of [{ modo: 'demo' }, { modo: 'otro' }, { url: '' }, { url: 'http://127.0.0.1:4000/api/v1' }, { url: 'http://localhost:4000/otra' }, { url: 'http://usuario:clave@localhost:4000/api/v1' }]) {
    const c = cliente(opciones);
    await assert.rejects(c.api.sesion());
    assert.equal(c.llamadas.length, 0);
  }
});
test('invitación y login empresarial usan POST con CSRF y sin empresa elegida al autenticar', async () => {
  const c = cliente({ status: 204 });
  const codigo = randomBytes(32).toString('base64url');
  const clave = randomBytes(24).toString('hex');
  await c.api.aceptarInvitacion(codigo, clave, clave);
  await c.api.login('empresa@example.invalid', clave, 'empresarial');
  await c.api.consultarInvitacion(codigo);
  assert.ok(c.llamadas[2].ruta.endsWith('/invitaciones/consultar'));
  for (const { ruta, opciones } of c.llamadas) {
    assert.ok(!ruta.includes(codigo) && !ruta.includes(clave));
    assert.equal(opciones.method, 'POST');
    assert.equal(opciones.headers['X-AYTANA-CSRF'], '1');
  }
  assert.ok(c.llamadas[0].ruta.endsWith('/invitaciones/aceptar'));
  const login = JSON.parse(c.llamadas[1].opciones.body);
  assert.equal(login.ambito, 'empresarial');
  assert.ok(!('empresaId' in login));
});
test('gestión de invitaciones informa falta de entrega y conflictos sin afirmar éxito', async () => {
  for (const status of [409, 503]) {
    const c = cliente({ status });
    await assert.rejects(c.api.invitacionInicial('empresa', 'emitir'),
      e => e.status === status && /invitaci/.test(e.message) && !e.message.includes('RUC'));
    assert.deepEqual(JSON.parse(c.llamadas[0].opciones.body), { empresaId: 'empresa', operacion: 'emitir' });
  }
});
test('archivar sede distingue activos vinculados de un cambio de versión', async () => {
  for (const codigoError of ['ACTIVOS_VINCULADOS', 'VERSION_DESACTUALIZADA']) {
    const c = cliente({ status: 409, codigoError });
    const motivo = codigoError === 'ACTIVOS_VINCULADOS' ? /activos sin archivar/ : /otra sesión/;
    await assert.rejects(c.api.eliminarSede('m', { id: 's', version: 1 }),
      e => e.status === 409 && motivo.test(c.mensajeApi(e)));
  }
});
test('login global usa cookies, CSRF y JSON sin persistencia', async () => {
  const c = cliente();
  await c.api.login('ficticio@example.test', 'clave-ficticia-solo-test');
  const { ruta, opciones } = c.llamadas[0];
  assert.ok(ruta.endsWith('/auth/login'));
  assert.equal(opciones.credentials, 'include'); assert.equal(opciones.cache, 'no-store');
  assert.equal(opciones.headers['X-AYTANA-CSRF'], '1');
  assert.equal(JSON.parse(opciones.body).ambito, 'global');
});
test('401 invalida sesión; 403 y login inválido no disparan expiración', async () => {
  const c = cliente({ status: 401 });
  await assert.rejects(c.api.sesion(), e => e.status === 401);
  assert.deepEqual(c.eventos, ['aytana:sesion-expirada']);
  const prohibido = cliente({ status: 403 });
  await assert.rejects(prohibido.api.empresas(''), e => e.status === 403);
  assert.equal(prohibido.eventos.length, 0);
  const login = cliente({ status: 401 });
  await assert.rejects(login.api.login('ficticio@example.test', 'invalida'));
  assert.equal(login.eventos.length, 0);
});
test('duplicados y servidor desconectado producen errores sin fallback', async () => {
  const c = cliente({ status: 409 });
  await assert.rejects(c.api.crearEmpresa({}), e => e.status === 409 && e.message.includes('RUC'));
  const offline = cliente({ fallo: true });
  await assert.rejects(offline.api.empresas(''));
  assert.equal(offline.llamadas.length, 1);
});
test('consultas, cancelación y logout conservan contrato', async () => {
  const c = cliente(); const control = new AbortController();
  await c.api.empresas('buscar=AYTANA&estado=pendiente&pagina=2&limite=20', control.signal);
  assert.ok(c.llamadas[0].ruta.endsWith('pagina=2&limite=20'));
  assert.ok(c.llamadas[0].opciones.signal instanceof AbortSignal);
  await c.api.empresa('id/contenido');
  assert.ok(c.llamadas[1].ruta.endsWith('id%2Fcontenido'));
  const salida = cliente({ status: 204 });
  assert.equal(await salida.api.logout(), undefined);
  assert.equal(salida.llamadas[0].opciones.headers['X-AYTANA-CSRF'], '1');
});

test('dos lectores comparten GET y cancelar uno conserva al segundo', async () => {
  const c = cliente(), control = new AbortController();
  const primera = c.api.empresas('pagina=1', control.signal);
  const segunda = c.api.empresas('pagina=1');
  control.abort();
  await assert.rejects(primera);
  await segunda;
  assert.equal(c.llamadas.length, 1);
  assert.equal(c.llamadas[0].opciones.signal.aborted, false);
});
test('429 impide repetir durante Retry-After y permite consultar al vencer', async () => {
  const c = cliente({ status: 429 });
  await assert.rejects(c.api.sesion(), e => e.status === 429 && e.reintentarEn > Date.now());
  await assert.rejects(c.api.sesion());
  assert.equal(c.llamadas.length, 1);
  assert.equal(c.eventos.length, 0);
  await new Promise(resolve => setTimeout(resolve, 1050));
  await assert.rejects(c.api.sesion());
  assert.equal(c.llamadas.length, 2);
});
