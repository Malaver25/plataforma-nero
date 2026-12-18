import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomInt } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdtemp, rm, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as esperar } from 'node:timers/promises';
import pg from 'pg';
import { cargarEntorno, validarBaseLocal } from '../scripts/local-url.mjs';
import { crearApp } from '../dist/app.js';
import { leerConfiguracion } from '../dist/config.js';
import { crearCliente } from '../dist/db.js';
import { crearSecreto, hashSecreto } from '../dist/dominios/autenticacion/criptografia.js';

// Prueba explícita, separada de las suites que usan EntregaMemoria.
test('alta, invitación SMTP, activación, sesión empresarial y recuperación local', async t => {
  const exe = process.env.MAILPIT_EXE;
  assert.ok(exe, 'Falta MAILPIT_EXE');
  cargarEntorno();
  const url = validarBaseLocal(process.env.TEST_APP_DATABASE_URL, true);
  const admin = new pg.Client({ connectionString: validarBaseLocal(process.env.TEST_DATABASE_URL, true) });
  const db = crearCliente(url);
  const host = '127.0.0.1', smtp = randomInt(20000, 30000), ui = randomInt(30000, 40000);
  const buzon = 'http://' + host + ':' + ui;
  const dir = await mkdtemp(join(tmpdir(), 'aytana-buzon-'));
  const archivo = join(dir, 'correo.db');
  const mp = spawn(exe, ['--listen', host + ':' + ui, '--smtp', host + ':' + smtp,
    '--database', archivo, '--disable-version-check', '--smtp-disable-rdns', '--quiet'], {
    windowsHide: true, stdio: 'ignore', env: { SystemRoot: process.env.SystemRoot, TEMP: process.env.TEMP, TMP: process.env.TMP },
  });
  t.after(async () => {
    if (mp.pid && mp.exitCode === null && !mp.killed) {
      const fin = once(mp, 'exit');
      mp.kill();
      await fin;
    }
    for (const sufijo of ['', '-wal', '-shm', '-journal']) await rm(archivo + sufijo, { force: true });
    await rmdir(dir);
  });
  await once(mp, 'spawn');
  for (let i = 0; i < 50; i++) {
    assert.equal(mp.exitCode, null, 'No arrancó Mailpit');
    if (await fetch(buzon + '/readyz').then(r => r.ok, () => false)) break;
    await esperar(100);
  }
  assert.ok((await fetch(buzon + '/readyz')).ok);
  const config = leerConfiguracion({ APP_DATABASE_URL: url, NODE_ENV: 'test', MAIL_DELIVERY: 'mailpit', SMTP_PORT: String(smtp) });
  const server = crearApp(config, db).listen(0, host);
  await once(server, 'listening');
  t.after(async () => { await new Promise(done => server.close(done)); await db.$disconnect(); });
  const api = 'http://' + host + ':' + server.address().port + '/api/v1';
  const post = (ruta, body, Cookie = '') => fetch(api + ruta, {
    method: 'POST', headers: { Origin: config.origins[0], 'X-AYTANA-CSRF': '1', 'Content-Type': 'application/json', Cookie },
    body: JSON.stringify(body),
  });
  const id = randomUUID(), sesion = crearSecreto(), correo = id + '@example.invalid';
  await admin.connect();
  t.after(async () => {
    try {
      await admin.query('ROLLBACK');
      await admin.query("UPDATE cuenta SET estado='desactivada',desactivada_en=clock_timestamp() WHERE id=$1 OR correo_canonico=$2", [id, correo]);
      await admin.query('UPDATE sesion SET revocada_en=clock_timestamp() WHERE cuenta_id=$1 AND revocada_en IS NULL', [id]);
    } finally { await admin.end(); }
  });
  await admin.query('BEGIN');
  await admin.query("INSERT INTO cuenta(id,correo,correo_canonico,estado) VALUES ($1,$2,$2,'activa')", [id, 'global-' + correo]);
  await admin.query("INSERT INTO cuenta_rol_global(cuenta_id,rol_global_id) SELECT $1,id FROM rol_global WHERE codigo='administrador_global_inicial'", [id]);
  await admin.query("INSERT INTO sesion(id,cuenta_id,ambito,secreto_hash,expira_en) VALUES(gen_random_uuid(),$1,'global',$2,clock_timestamp()+interval '10 minutes')", [id, hashSecreto(sesion)]);
  await admin.query('COMMIT');
  const cookie = 'aytana_session=' + sesion;
  const crearEmpresa = correoAdministrador => post('/administracion/empresas', {
    razonSocial: 'Mailpit ' + id, nombreComercial: 'Prueba local', ruc: '27' + randomInt(100000000, 1000000000),
    moneda: 'PEN', zonaHoraria: 'America/Lima', nombreAdministrador: 'Prueba local', correoAdministrador,
  }, cookie);
  const alta = await crearEmpresa(correo);
  assert.equal(alta.status, 201);
  const empresa = (await alta.json()).data.empresa;
  assert.equal(empresa.estado, 'pendiente');
  async function ficha(id, estado, gestionable, email = correo) {
    const r = await fetch(api + '/administracion/empresas/' + id, { headers: { Cookie: cookie } });
    assert.equal(r.status, 200);
    const { administradorInicial: a } = (await r.json()).data;
    assert.ok(a && a.nombre === 'Prueba local' && a.correo === email);
    assert.equal(a.estado, estado);
    assert.equal(a.gestionable, gestionable);
    assert.deepEqual(Object.keys(a).sort(), ['correo','estado','expira','gestionable','nombre']);
  }
  await ficha(empresa.id, 'sin_emitir', true);
  async function recibir(asunto) {
    const lista = await (await fetch(buzon + '/api/v1/messages')).json();
    const item = lista.messages.find(m => m.Subject.includes(asunto) && m.To[0].Address === correo);
    assert.ok(item, 'Falta correo esperado');
    const mensaje = await (await fetch(buzon + '/api/v1/message/' + item.ID)).json();
    if (asunto === 'Activa') {
      const href = mensaje.HTML.match(/href="([^"]+)"/)?.[1];
      assert.ok(href && mensaje.HTML.includes('>Activar mi cuenta</a>') && mensaje.Text.includes(href));
      const enlace = new URL(href);
      assert.ok(enlace.origin === 'http://localhost:3000' && enlace.pathname === '/aceptar-invitacion' && !enlace.search);
      assert.ok(/^#[A-Za-z0-9_-]{43}$/.test(enlace.hash));
      return enlace.hash.slice(1);
    }
    const codigo = mensaje.Text.match(/^[A-Za-z0-9_-]{43}\r?$/m)?.[0].trim();
    assert.ok(codigo && mensaje.HTML.includes(codigo) && !item.Subject.includes(codigo));
    return codigo;
  }
  const emitir = await post('/invitaciones/inicial', { empresaId: empresa.id, operacion: 'emitir' }, cookie);
  assert.equal(emitir.status, 200);
  await ficha(empresa.id, 'vigente', true);
  const token = await recibir('Activa');
  assert.ok(!(await emitir.text()).includes(token));
  const consultar = () => post('/invitaciones/consultar', { token });
  assert.equal((await fetch(api + '/invitaciones/consultar')).status, 404);
  assert.equal((await post('/invitaciones/consultar', { token, empresaId: randomUUID() })).status, 400);
  assert.equal((await post('/invitaciones/consultar', { token: crearSecreto() })).status, 400);
  for (let i = 0; i < 2; i++) {
    const r = await consultar();
    assert.equal(r.status, 200);
    const datos = await r.json();
    assert.ok(Object.keys(datos.data).join() === 'razonSocial' && datos.data.razonSocial === empresa.razonSocial);
  }
  const contrasena = crearSecreto();
  const aceptar = () => post('/invitaciones/aceptar', { token, contrasena, confirmacion: contrasena });
  assert.equal((await aceptar()).status, 204);
  await ficha(empresa.id, 'aceptada', false);
  assert.equal((await consultar()).status, 400);
  assert.equal((await aceptar()).status, 400);
  const login = await post('/auth/login', { correo, contrasena, ambito: 'empresarial' });
  assert.equal(login.status, 200);
  const usuario = (await login.json()).data.usuario;
  assert.equal(usuario.empresaId, empresa.id);
  assert.deepEqual(usuario.permisos.sort(), ['activos.consultar','activos.crear','activos.editar','activos.eliminar',
    'departamentos.consultar','departamentos.crear','departamentos.editar','departamentos.eliminar',
    'normas.archivar','normas.consultar','normas.crear','normas.editar','normas.exportar','normas.restaurar',
      'organizacion.configurar','organizacion.consultar','organizacion.editar',
    'personalizacion.consultar','personalizacion.editar',
    'procesos.consultar','procesos.crear','procesos.editar','procesos.eliminar',
    'sedes.consultar','sedes.crear','sedes.editar','sedes.eliminar']);
  const propia = login.headers.get('set-cookie').split(';')[0];
  await t.test('Personalización inicial, concurrencia, persistencia y auditoría',async()=>{
    const ruta='/organizacion/personalizacion';
    const leer=(sufijo='',Cookie=propia)=>fetch(api+ruta+sufijo,{headers:{Cookie}});
    assert.equal((await leer('',cookie)).status,403);
    assert.equal((await leer('/inicio',cookie)).status,403);
    const inicial={paneles:true,indicadores:true,version:0};
    assert.deepEqual((await (await leer()).json()).data,inicial);
    const datos={...inicial,paneles:false,membresiaId:usuario.membresiaId};
    const escribir=d=>post(ruta+'/editar',d,propia);
    for(const extra of [{empresaId:empresa.id},{paneles:1},{color:'Azul'},{menu:true},{version:-1}])
      assert.equal((await escribir({...datos,...extra})).status,400);
    assert.equal((await escribir({...datos,membresiaId:randomUUID()})).status,403);
    const carrera=await Promise.all([escribir(datos),escribir(datos)]);
    assert.deepEqual(carrera.map(r=>r.status).sort(),[200,409]);
    assert.deepEqual((await (await leer('/inicio')).json()).data,{paneles:false,indicadores:true});
    const cambio={...datos,version:1,paneles:true,indicadores:false};
    assert.equal((await escribir(cambio)).status,200);
    assert.equal((await escribir(cambio)).status,409);
    assert.deepEqual((await (await leer()).json()).data,{paneles:true,indicadores:false,version:2});
    await admin.query('BEGIN READ ONLY');
    try {
      await admin.query("SELECT set_config('app.empresa_id',$1,true)",[empresa.id]);
      assert.equal((await admin.query("SELECT 1 FROM evento_auditoria WHERE empresa_id=$1 AND accion='personalizacion.editar'",[empresa.id])).rowCount,2);
    } finally { await admin.query('ROLLBACK'); }
  });
  await t.test('Configuración compartida, campos reservados, concurrencia y auditoría', async () => {
    const ruta = '/organizacion/configuracion';
    const leer = (path = ruta, Cookie = propia) => fetch(api + path, { headers: { Cookie } });
    const ficha = async path => (await (await leer(path)).json()).data.organizacion;
    assert.equal((await leer(ruta, cookie)).status, 403);
    assert.equal((await leer(ruta + '?empresaId=' + randomUUID())).status, 400);
    const inicial = await ficha();
    assert.equal(inicial.id, empresa.id);
    const datos = { membresiaId: usuario.membresiaId, version: inicial.version,
      nombreComercial: 'Prueba', telefono: '+51 123456', correoContacto: 'prueba@example.test' };
    const guardar = extra => post(ruta + '/editar', { ...datos, actividad: 'Servicios', ...extra }, propia);
    for (const campo of ['empresaId','razonSocial','ruc','direccion','region','ciudad','codigoPostal','pais',
      'tipoPersona','formaJuridica','monedaBase','zonaHoraria','logo','logoArchivoId'])
      assert.equal((await guardar({ [campo]: 'Reservado' })).status, 400);
    assert.equal((await guardar({ membresiaId: randomUUID() })).status, 403);
    assert.equal((await guardar({ actividad: 1 })).status, 400);
    assert.equal((await post('/organizacion/editar', { ...datos, actividad: 'Otra' }, propia)).status, 400);
    const resultados = await Promise.all([guardar(), guardar()]);
    assert.deepEqual(resultados.map(r => r.status).sort(), [200,409]);
    const actual = await ficha('/organizacion');
    assert.equal(actual.nombreComercial, datos.nombreComercial);
    assert.equal(actual.telefono, datos.telefono);
    assert.equal(actual.correoContacto, datos.correoContacto);
    assert.ok(!('actividad' in actual));
    assert.equal((await post('/organizacion/editar', datos, propia)).status, 409);
    assert.equal((await post('/organizacion/editar', { ...datos, version: actual.version, telefono: null }, propia)).status, 200);
    assert.equal((await guardar({ version: actual.version })).status, 409);
    const final = await ficha();
    assert.equal(final.actividad, 'Servicios');
    assert.equal(final.telefono, null);
    assert.equal(final.version, inicial.version + 2);
    await admin.query('BEGIN READ ONLY');
    try {
      await admin.query("SELECT set_config('app.empresa_id',$1,true)", [empresa.id]);
      assert.equal((await admin.query("SELECT 1 FROM evento_auditoria WHERE empresa_id=$1 AND accion='organizacion.configurar'", [empresa.id])).rowCount, 1);
    } finally { await admin.query('ROLLBACK'); }
  });
  assert.equal((await post('/auth/logout', {}, propia)).status, 204);
  assert.equal((await fetch(api + '/auth/session', { headers: { Cookie: propia } })).status, 401);
  assert.equal((await post('/recuperacion/solicitar', { correo })).status, 202);
  const nueva = crearSecreto();
  assert.equal((await post('/recuperacion/confirmar', {
    token: await recibir('Recupera'), contrasena: nueva, confirmacion: nueva,
  })).status, 204);
  const cerrado = once(mp, 'exit');
  mp.kill();
  await cerrado;
  assert.equal((await post('/recuperacion/solicitar', { correo })).status, 503);
  const pendiente = await crearEmpresa('offline-' + correo);
  assert.equal(pendiente.status, 201);
  const empresaId = (await pendiente.json()).data.empresa.id;
  const fallo = await post('/invitaciones/inicial', { empresaId, operacion: 'emitir' }, cookie);
  assert.equal(fallo.status, 503);
  assert.equal((await fallo.json()).error.codigo, 'ENTREGA_FALLIDA');
  await ficha(empresaId, 'vigente', true, 'offline-' + correo);
  assert.equal((await post('/invitaciones/inicial', { empresaId, operacion: 'revocar' }, cookie)).status, 200);
  await ficha(empresaId, 'revocada', true, 'offline-' + correo);
});
