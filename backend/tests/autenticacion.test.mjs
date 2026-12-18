import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import pg from 'pg';
import { crearApp } from '../dist/app.js';
import { leerConfiguracion } from '../dist/config.js';
import { crearCliente } from '../dist/db.js';
import { hashContrasena, hashSecreto, crearSecreto } from '../dist/dominios/autenticacion/criptografia.js';
import { ServicioAutenticacion, exigirPermiso } from '../dist/dominios/autenticacion/servicio.js';
import { cargarEntorno, validarBaseLocal } from '../scripts/local-url.mjs';
import { comprobarSedes } from './sedes.mjs';
cargarEntorno();
test('autenticación HTTP real, sesiones y contexto empresarial', async t => {
  const admin = new pg.Client({ connectionString: validarBaseLocal(process.env.TEST_DATABASE_URL, true) });
  const appUrl = validarBaseLocal(process.env.TEST_APP_DATABASE_URL, true);
  const config = leerConfiguracion({ APP_DATABASE_URL: appUrl, NODE_ENV: 'test', RATE_LIMIT_MAX: '1000', LOGIN_RATE_LIMIT_MAX: '100' });
  const db = crearCliente(appUrl);
  const service = new ServicioAutenticacion(db, 28800);
  const usuarios = [0, 1].map(() => ({ cuenta: randomUUID(), empresa: randomUUID(), persona: randomUUID(), rol: randomUUID(), membresia: randomUUID(), permiso: randomUUID() }));
  const clave = crearSecreto(); const hash = await hashContrasena(clave);
  const global = randomUUID(), rolGlobal = randomUUID();
  let server;
  try {
    await admin.connect(); await admin.query('BEGIN');
    for (const u of usuarios) {
      await admin.query("SELECT set_config('app.empresa_id',$1,true)", [u.empresa]);
      await admin.query("INSERT INTO cuenta(id,correo,correo_canonico,estado) VALUES ($1,$2,$2,'activa')", [u.cuenta, `${u.cuenta}@example.invalid`]);
      await admin.query('INSERT INTO credencial(cuenta_id,hash_argon2id) VALUES ($1,$2)', [u.cuenta, hash]);
      await admin.query("INSERT INTO empresa(id,razon_social,ruc,estado,moneda,zona_horaria) VALUES ($1,'Fixture autenticacion',$2,'activa','PEN','America/Lima')", [u.empresa, `28${String(BigInt('0x' + u.empresa.replaceAll('-', '').slice(0, 12)) % 1000000000n).padStart(9, '0')}`]);
      await admin.query("INSERT INTO persona(id,empresa_id,nombre,apellidos,estado) VALUES ($1,$2,'Persona',$3,'activa')", [u.persona, u.empresa, u === usuarios[0] ? 'Norte' : 'Sur']);
      await admin.query("INSERT INTO rol_empresarial(id,empresa_id,codigo,nombre) VALUES ($1,$2,'fixture',$3)", [u.rol, u.empresa, u === usuarios[0] ? 'Coordinación' : 'Supervisión']);
      await admin.query("INSERT INTO membresia(id,empresa_id,cuenta_id,persona_id,rol_empresarial_id,estado,activada_en) VALUES ($1,$2,$3,$4,$5,'activa',CURRENT_TIMESTAMP)", [u.membresia, u.empresa, u.cuenta, u.persona, u.rol]);
      await admin.query("INSERT INTO permiso(id,codigo,ambito,recurso,accion,descripcion) VALUES ($1,$2,'empresarial',$2,'leer','Fixture')", [u.permiso, u.permiso]);
      await admin.query('INSERT INTO rol_empresarial_permiso(empresa_id,rol_empresarial_id,permiso_id) VALUES ($1,$2,$3)', [u.empresa, u.rol, u.permiso]);
    }
    await admin.query("INSERT INTO cuenta(id,correo,correo_canonico,estado) VALUES ($1,$2,$2,'activa')", [global, `${global}@example.invalid`]);
    await admin.query('INSERT INTO credencial(cuenta_id,hash_argon2id) VALUES ($1,$2)', [global, hash]);
    await admin.query("INSERT INTO rol_global(id,codigo,nombre) VALUES ($1,$2,'Fixture global')", [rolGlobal, rolGlobal]);
    await admin.query('INSERT INTO cuenta_rol_global(cuenta_id,rol_global_id) VALUES ($1,$2)', [global, rolGlobal]);
    await admin.query('COMMIT');
    server = crearApp(config, db).listen(0, '127.0.0.1'); await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/api/v1/auth`;
    const headers = { Origin: 'http://localhost:3000', 'X-AYTANA-CSRF': '1', 'Content-Type': 'application/json' };
    const login = (u = usuarios[0], extra = {}) => fetch(`${base}/login`, { method: 'POST', headers, body: JSON.stringify({ correo: `${u.cuenta}@example.invalid`, contrasena: clave, ...extra }) });
    let cookieA, cookieB, tokenA;
    await t.test('credenciales válidas, hash de sesión, cookie y ámbito propio', async () => {
      const response = await login(); assert.equal(response.status, 200);
      const set = response.headers.get('set-cookie'); assert.ok(set.includes('HttpOnly')); assert.ok(set.includes('SameSite=Strict'));
      cookieA = set.split(';')[0]; tokenA = cookieA.slice(cookieA.indexOf('=') + 1);
      const payload = await response.json(); assert.equal(payload.data.usuario.empresaId, usuarios[0].empresa); assert.equal(payload.data.secreto, undefined);
      assert.equal(payload.data.usuario.nombre, 'Persona Norte');
      assert.equal(payload.data.usuario.rol, 'Coordinación');
      assert.equal(payload.data.usuario.correo, `${usuarios[0].cuenta}@example.invalid`);
      const { rows } = await admin.query('SELECT secreto_hash,expira_en,creada_en FROM sesion WHERE cuenta_id=$1', [usuarios[0].cuenta]);
      assert.equal(rows.length, 1); assert.ok(rows[0].secreto_hash.equals(hashSecreto(tokenA))); assert.equal(rows[0].secreto_hash.length, 32);
      assert.ok(Math.abs(rows[0].expira_en - rows[0].creada_en - 28800000) < 1000);
      cookieB = (await login(usuarios[1])).headers.get('set-cookie').split(';')[0];
    });
    await t.test('errores genéricos: contraseña, correo inexistente y cuenta inactiva', async () => {
      const incorrecta = await login(usuarios[0], { contrasena: 'incorrecta' });
      const inexistente = await login({ cuenta: randomUUID() });
      await admin.query("UPDATE cuenta SET estado='desactivada',desactivada_en=clock_timestamp() WHERE id=$1", [usuarios[0].cuenta]);
      const inactiva = await login();
      assert.equal((await fetch(`${base}/session`, { headers: { Cookie: cookieA } })).status, 401);
      const mensajes = [];
      for (const response of [incorrecta, inexistente, inactiva]) { assert.equal(response.status, 401); mensajes.push((await response.json()).error); }
      assert.deepEqual(mensajes[0], mensajes[1]); assert.deepEqual(mensajes[0], mensajes[2]);
      await admin.query("UPDATE cuenta SET estado='activa',desactivada_en=NULL WHERE id=$1", [usuarios[0].cuenta]);
    });
    await t.test('sin sesión, cookies manipuladas y campos de empresa rechazados', async () => {
      for (const cookie of ['', 'aytana_session=invalida', `aytana_session=${crearSecreto()}`, `${cookieA}; ${cookieA}`]) {
        assert.equal((await fetch(`${base}/session`, { headers: { Cookie: cookie } })).status, 401);
      }
      assert.equal((await login(usuarios[0], { empresaId: usuarios[1].empresa })).status, 400);
      const actual = await fetch(`${base}/session?empresaId=${usuarios[1].empresa}`, { headers: { Cookie: cookieA, 'X-Empresa-Id': usuarios[1].empresa } });
      const identidad = (await actual.json()).data.usuario;
      assert.equal(identidad.empresaId, usuarios[0].empresa);
      assert.equal(identidad.nombre, 'Persona Norte');
      assert.equal(identidad.rol, 'Coordinación');
      assert.deepEqual(identidad.permisos, [usuarios[0].permiso]);
    });
    await t.test('CSRF y origen restrictivo en login/logout', async () => {
      for (const h of [{ 'Content-Type': 'application/json' }, { ...headers, 'X-AYTANA-CSRF': '' }, { ...headers, Origin: 'https://ajeno.invalid' }]) {
        for (const path of ['login', 'logout']) assert.equal((await fetch(`${base}/${path}`, { method: 'POST', headers: { ...h, Cookie: cookieA }, body: '{}' })).status, 403);
      }
    });
    await t.test('sesiones expiradas y revocadas', async () => {
      for (const expirada of [true, false]) {
        const secreto = crearSecreto();
        await admin.query("INSERT INTO sesion(id,cuenta_id,membresia_id,ambito,secreto_hash,creada_en,expira_en,revocada_en) VALUES ($1,$2,$3,'empresarial',$4,clock_timestamp()-interval '2 hours',clock_timestamp()+($5::int * interval '1 hour'),CASE WHEN $5=1 THEN clock_timestamp() ELSE NULL END)", [randomUUID(), usuarios[0].cuenta, usuarios[0].membresia, hashSecreto(secreto), expirada ? -1 : 1]);
        assert.equal((await fetch(`${base}/session`, { headers: { Cookie: `aytana_session=${secreto}` } })).status, 401);
      }
    });
    await t.test('contexto transaccional y autorización por defecto', async () => {
      assert.throws(() => exigirPermiso({ permisos: [] }, 'no-concedido'), e => e.status === 403);
      const rows = await service.enEmpresa(tokenA, randomUUID(), usuarios[0].permiso, (tx, empresaId) => tx.persona.findMany({ where: { empresa_id: empresaId }, select: { id: true } }));
      assert.deepEqual(rows.map(r => r.id), [usuarios[0].persona]);
      const ajenas = await service.enEmpresa(tokenA, randomUUID(), usuarios[0].permiso, tx => tx.persona.findMany({ where: { empresa_id: usuarios[1].empresa } }));
      assert.equal(ajenas.length, 0);
      await assert.rejects(service.enEmpresa(tokenA, randomUUID(), usuarios[1].permiso, async () => null), e => e.status === 403);
      const otro = await fetch(`${base}/session`, { headers: { Cookie: cookieB } });
      const identidad = (await otro.json()).data.usuario;
      assert.equal(identidad.empresaId, usuarios[1].empresa);
      assert.equal(identidad.nombre, 'Persona Sur');
      assert.equal(identidad.rol, 'Supervisión');
      assert.equal(identidad.correo, `${usuarios[1].cuenta}@example.invalid`);
    });
    await t.test('Organización propia: autorización por operación, persistencia y aislamiento', async () => {
      const url = base.replace(/auth$/, 'organizacion');
      const [a,b] = usuarios;
      const leer = (Cookie, extra = '') => fetch(url + extra, { headers: { Cookie, 'X-Empresa-Id': b.empresa } });
      const datos = { membresiaId: a.membresia, version: 1, nombreComercial: 'Nombre Norte', correoContacto: 'norte@example.invalid', telefono: '+51 000 000 000' };
      const editar = (Cookie, cambios = {}, h = headers) => fetch(url + '/editar', {
        method: 'POST', headers: { ...h, Cookie }, body: JSON.stringify({ ...datos, ...cambios }),
      });
      async function permiso(u, accion, habilitar = true) {
        await admin.query('BEGIN');
        await admin.query("SELECT set_config('app.empresa_id',$1,true)", [u.empresa]);
        const sql = habilitar
          ? 'INSERT INTO rol_empresarial_permiso(empresa_id,rol_empresarial_id,permiso_id) SELECT $1,$2,id FROM permiso WHERE codigo=$3'
          : 'DELETE FROM rol_empresarial_permiso WHERE empresa_id=$1 AND rol_empresarial_id=$2 AND permiso_id=(SELECT id FROM permiso WHERE codigo=$3)';
        assert.equal((await admin.query(sql,[u.empresa,u.rol,'organizacion.'+accion])).rowCount,1);
        await admin.query('COMMIT');
      }
      assert.equal((await leer('')).status,401);
      assert.equal((await editar('')).status,401);
      assert.equal((await leer(cookieA)).status,403);
      assert.equal((await editar(cookieA)).status,403);
      await permiso(a,'consultar');
      const inicial = (await (await leer(cookieA)).json()).data.organizacion;
      assert.equal(inicial.id,a.empresa);
      assert.equal((await leer(cookieA,'?empresaId='+b.empresa)).status,400);
      assert.equal((await editar(cookieA)).status,403);
      await permiso(a,'editar');
      assert.equal((await leer(cookieA,'/configuracion')).status,403);
      const configurar = (h, membresiaId = a.membresia) => fetch(url + '/configuracion/editar', {
        method: 'POST', headers: { ...h, Cookie: cookieA },
        body: JSON.stringify({ ...datos, membresiaId, actividad: 'Servicios' }),
      });
      assert.equal((await configurar({})).status, 403);
      assert.equal((await configurar(headers)).status, 403);
      await permiso(a, 'configurar');
      assert.equal((await leer(cookieA, '/configuracion')).status, 403);
      assert.equal((await configurar(headers, b.membresia)).status, 403);
      assert.equal((await configurar(headers)).status, 403); // Un permiso aislado no convierte un rol ordinario en inicial.
      await permiso(a, 'configurar', false);
      // También la función privilegiada debe validar la sesión y el contexto por sí misma.
      await service.conSesion(tokenA, randomUUID(), async tx => {
        const [privilegios] = await tx.$queryRaw`SELECT
          has_column_privilege(current_user,'empresa','telefono','UPDATE') AS directo,
          has_function_privilege(current_user,'public.permisos_organizacion_inicial(uuid,uuid)','EXECUTE') AS conceder`;
        assert.deepEqual(privilegios,{directo:false,conceder:false});
        await tx.$queryRaw`SELECT set_config('app.empresa_id',${b.empresa},true)`;
        const [intento] = await tx.$queryRaw`SELECT public.editar_organizacion(${tokenA},1,NULL,NULL,NULL,gen_random_uuid()) AS resultado`;
        assert.equal(intento.resultado,'denegado');
        const [config] = await tx.$queryRaw`SELECT public.configurar_organizacion(${tokenA},1,NULL,NULL,NULL,NULL,gen_random_uuid()) AS resultado`;
        assert.equal(config.resultado,'denegado');
      });
      assert.equal((await editar(cookieA,{},{})).status,403);
      assert.equal((await editar(cookieA,{ membresiaId:b.membresia })).status,403);
      for (const extra of [{empresaId:b.empresa},{ruc:'00000000000'},{estado:'activa'},{razonSocial:'Otra'},
        {direccion:'Otra'},{zonaHoraria:'UTC'},{monedaBase:'USD'},{correoContacto:'invalido'},{telefono:'abc'},{version:0}]) {
        assert.equal((await editar(cookieA,extra)).status,400);
      }
      const carrera = await Promise.all([editar(cookieA),editar(cookieA)]);
      assert.deepEqual(carrera.map(r=>r.status).sort(),[200,409]);
      const guardada = (await (await leer(cookieA)).json()).data.organizacion;
      assert.deepEqual(guardada, { ...inicial, nombreComercial: datos.nombreComercial, correoContacto: datos.correoContacto, telefono: datos.telefono, version: inicial.version+1 });
      await permiso(b,'consultar');
      const otra = (await (await leer(cookieB)).json()).data.organizacion;
      assert.equal(otra.id,b.empresa);
      assert.equal(otra.nombreComercial,null);
      assert.equal((await editar(cookieB,{membresiaId:b.membresia})).status,403);
      await admin.query('BEGIN');
      await admin.query("SELECT set_config('app.empresa_id',$1,true)",[a.empresa]);
      const eventos = await admin.query("SELECT detalle FROM evento_auditoria WHERE empresa_id=$1 AND actor_membresia_id=$2 AND accion='organizacion.editar'",[a.empresa,a.membresia]);
      assert.deepEqual(eventos.rows,[{detalle:{}}]);
      await admin.query('COMMIT');
      await permiso(a,'consultar',false);
      assert.equal((await editar(cookieA,{version:guardada.version})).status,403);
      assert.equal((await leer(cookieA)).status,403);
      await permiso(a,'editar',false);
      await permiso(b,'consultar',false);
    });
    await t.test('administrador global sin acceso empresarial implícito', async () => {
      assert.equal((await login({ cuenta: global })).status, 401);
      const response = await login({ cuenta: global }, { ambito: 'global' }); assert.equal(response.status, 200);
      const identidad = (await response.json()).data.usuario;
      assert.equal(identidad.empresaId, null);
      for (const campo of ['nombre', 'correo', 'rol', 'razonSocial']) assert.ok(!(campo in identidad));
      const token = response.headers.get('set-cookie').split(';')[0].split('=')[1];
      assert.equal((await fetch(base.replace(/auth$/, 'organizacion'), { headers: { Cookie: 'aytana_session='+token } })).status,403);
      assert.equal((await fetch(base.replace(/auth$/, 'organizacion/sedes'), { headers: { Cookie: 'aytana_session='+token } })).status,403);
      assert.equal((await fetch(base.replace(/auth$/, 'organizacion/procesos'), { headers: { Cookie: 'aytana_session='+token } })).status,403);
      await assert.rejects(service.enEmpresa(token, randomUUID(), usuarios[0].permiso, async () => null), e => e.status === 403);
      assert.equal((await login(usuarios[0], { ambito: 'global' })).status, 401);
    });
    await t.test('RLS identidad: sin contexto no se leen cuentas, hashes ni sesiones', async () => {
      for (const model of ['cuenta', 'credencial', 'sesion', 'cuenta_rol_global']) {
        assert.equal(await db[model].count(), 0, model);
      }
    });
    await t.test('RLS identidad: lectura propia y revocación ajena bloqueada incluso sin filtro empresarial', async () => {
      const ajena = (await admin.query('SELECT id FROM sesion WHERE cuenta_id=$1 LIMIT 1', [usuarios[1].cuenta])).rows[0].id;
      await service.conSesion(tokenA, randomUUID(), async tx => {
        assert.deepEqual((await tx.cuenta.findMany({ select: { id: true } })).map(r => r.id), [usuarios[0].cuenta]);
        assert.deepEqual((await tx.credencial.findMany({ select: { cuenta_id: true } })).map(r => r.cuenta_id), [usuarios[0].cuenta]);
        assert.ok((await tx.sesion.findMany({ select: { cuenta_id: true } })).every(r => r.cuenta_id === usuarios[0].cuenta));
        assert.equal((await tx.sesion.updateMany({ where: { id: ajena }, data: { revocada_en: new Date() } })).count, 0);
        assert.equal(await tx.cuenta_rol_global.count(), 0);
      });
      await assert.rejects(service.conSesion(tokenA, randomUUID(), tx => tx.sesion.create({ data: {
        id: randomUUID(), cuenta_id: usuarios[1].cuenta, membresia_id: usuarios[1].membresia,
        ambito: 'empresarial', secreto_hash: hashSecreto(crearSecreto()), expira_en: new Date(Date.now() + 60000),
      } })));
    });
    await t.test('identidad dual: ámbito global sin acceso a su propia empresa ni escalamiento', async () => {
      await admin.query('INSERT INTO cuenta_rol_global(cuenta_id,rol_global_id) VALUES ($1,$2)', [usuarios[0].cuenta, rolGlobal]);
      try {
        const session = await service.login({ correo: `${usuarios[0].cuenta}@example.invalid`, contrasena: clave, ambito: 'global' }, randomUUID());
        await service.conSesion(session.secreto, randomUUID(), async (tx, user) => {
          assert.equal(user.empresaId, null);
          for (const model of ['empresa', 'persona', 'membresia', 'rol_empresarial', 'rol_empresarial_permiso']) assert.equal(await tx[model].count(), 0, model);
          assert.deepEqual((await tx.cuenta_rol_global.findMany({ select: { cuenta_id: true } })).map(r => r.cuenta_id), [usuarios[0].cuenta]);
        });
        await assert.rejects(service.enEmpresa(session.secreto, randomUUID(), usuarios[0].permiso, async () => null), e => e.status === 403);
        assert.equal((await service.actual(tokenA, randomUUID())).empresaId, usuarios[0].empresa);
      } finally {
        await admin.query('DELETE FROM cuenta_rol_global WHERE cuenta_id=$1 AND rol_global_id=$2', [usuarios[0].cuenta, rolGlobal]);
      }
    });
    await t.test('misma conexión reutilizada: contexto de identidad no sobrevive commit ni rollback', async () => {
      const raw = new pg.Client({ connectionString: appUrl }); await raw.connect();
      try {
        for (const end of ['COMMIT', 'ROLLBACK']) {
          await raw.query('BEGIN');
          await raw.query("SELECT set_config('app.cuenta_id',$1,true),set_config('app.ambito','empresarial',true)", [usuarios[0].cuenta]);
          assert.equal((await raw.query('SELECT id FROM cuenta')).rowCount, 1);
          assert.equal((await raw.query('SELECT id FROM empresa')).rowCount, 1);
          await raw.query(end);
          assert.equal((await raw.query('SELECT id FROM cuenta')).rowCount, 0);
          assert.equal((await raw.query('SELECT id FROM empresa')).rowCount, 0);
        }
        await raw.query('BEGIN');
        await raw.query("SELECT set_config('app.cuenta_id',$1,true),set_config('app.ambito','empresarial',true)", [usuarios[1].cuenta]);
        assert.deepEqual((await raw.query('SELECT id FROM cuenta')).rows.map(r => r.id), [usuarios[1].cuenta]);
        assert.deepEqual((await raw.query('SELECT id FROM empresa')).rows.map(r => r.id), [usuarios[1].empresa]);
        await raw.query('ROLLBACK');
      } finally { await raw.end(); }
    });
    await t.test('sesión rechazada al desactivar membresía, rol o empresa', async () => {
      const u = usuarios[0];
      for (const [sql, restaurar, id] of [
        ["UPDATE membresia SET estado='inactiva',desactivada_en=clock_timestamp() WHERE id=$1", "UPDATE membresia SET estado='activa',desactivada_en=NULL WHERE id=$1", u.membresia],
        ['UPDATE rol_empresarial SET activo=false WHERE id=$1', 'UPDATE rol_empresarial SET activo=true WHERE id=$1', u.rol],
        ["UPDATE empresa SET estado='inactiva' WHERE id=$1", "UPDATE empresa SET estado='activa' WHERE id=$1", u.empresa],
      ]) {
        const cambiar = async statement => {
          await admin.query('BEGIN'); await admin.query("SELECT set_config('app.empresa_id',$1,true)", [u.empresa]);
          try { const result = await admin.query(statement, [id]); assert.equal(result.rowCount, 1); await admin.query('COMMIT'); }
          catch (error) { await admin.query('ROLLBACK'); throw error; }
        };
        await cambiar(sql);
        try { assert.equal((await fetch(`${base}/session`, { headers: { Cookie: cookieA } })).status, 401); }
        finally { await cambiar(restaurar); }
      }
    });
    await t.test('Sedes propias con dos empresas', t => comprobarSedes(t, { admin, service, usuarios, base, headers, cookieA, cookieB, tokenA }));
    await t.test('logout revoca y limpia cookie', async () => {
      const response = await fetch(`${base}/logout`, { method: 'POST', headers: { ...headers, Cookie: cookieA }, body: '{}' });
      assert.equal(response.status, 204); assert.ok(response.headers.get('set-cookie').includes('Expires=Thu, 01 Jan 1970'));
      assert.equal((await fetch(`${base}/session`, { headers: { Cookie: cookieA } })).status, 401);
    });
    await t.test('rate limiting y cookies Secure en producción', async () => {
      const limitado = crearApp({ ...config, NODE_ENV: 'production', LOGIN_RATE_LIMIT_MAX: 2 }, db).listen(0, '127.0.0.1'); await once(limitado, 'listening');
      const target = `http://127.0.0.1:${limitado.address().port}/api/v1/auth/login`;
      try {
        const options = { method: 'POST', headers, body: JSON.stringify({ correo: `${usuarios[1].cuenta}@example.invalid`, contrasena: clave }) };
        const response = await fetch(target, options); assert.equal(response.status, 200);
        assert.ok(response.headers.get('set-cookie').includes('__Host-aytana_session=')); assert.ok(response.headers.get('set-cookie').includes('Secure'));
        assert.equal((await fetch(target, options)).status, 200); assert.equal((await fetch(target, options)).status, 429);
      } finally { await new Promise(resolve => limitado.close(resolve)); }
    });
  } finally {
    await admin.query('ROLLBACK').catch(() => {});
    // Auditoría es inmutable: conservar fixtures identificables; desactivar cuentas y revocar sesiones.
    await admin.query("UPDATE cuenta SET estado='desactivada',desactivada_en=clock_timestamp() WHERE id=ANY($1::uuid[])", [[...usuarios.map(u => u.cuenta), global]]);
    try {
      await admin.query('UPDATE sesion SET revocada_en=GREATEST(clock_timestamp(),creada_en) WHERE cuenta_id=ANY($1::uuid[]) AND revocada_en IS NULL', [[...usuarios.map(u => u.cuenta), global]]);
    } finally {
      if (server) await new Promise(resolve => server.close(resolve));
      await db.$disconnect(); await admin.end();
    }
  }
});
