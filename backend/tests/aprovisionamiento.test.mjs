import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PassThrough } from 'node:stream';
import { spawnSync } from 'node:child_process';
import pg from 'pg';
import { aprovisionar, conexionInicial } from '../dist/administracion/aprovisionar.js';
import { inicialSchema } from '../dist/administracion/validaciones.js';
import { leerSecreto } from '../dist/administracion/entrada-protegida.js';
import { crearSecreto } from '../dist/dominios/autenticacion/criptografia.js';
import { ServicioAutenticacion } from '../dist/dominios/autenticacion/servicio.js';
import { crearCliente } from '../dist/db.js';
import { cargarEntorno, validarBaseLocal } from '../scripts/local-url.mjs';
cargarEntorno();

test('entrada protegida sin eco y rechazo de canales inseguros', async () => {
  const input = new PassThrough(); const output = new PassThrough(); let visible = '';
  input.isTTY = true; input.isRaw = false; input.setRawMode = value => { input.isRaw = value; };
  output.isTTY = true; output.on('data', data => { visible += data.toString(); });
  const secret = crearSecreto(); const promise = leerSecreto('Contraseña: ', input, output);
  input.write(`${secret}\r`); assert.ok((await promise) === secret);
  assert.equal(input.isRaw, false); assert.equal(visible, 'Contraseña: \n');
  const cancel = leerSecreto('Cancelar: ', input, output);
  const rejected = assert.rejects(cancel, e => e.codigo === 'CANCELADO'); input.write('\x03'); await rejected;
  assert.equal(input.isRaw, false);
  input.isTTY = false; await assert.rejects(leerSecreto('No leer: ', input, output), e => e.codigo === 'TERMINAL_REQUERIDA');
  const cli = spawnSync(process.execPath, ['dist/administracion/cli.js', '--test'], { encoding: 'utf8', windowsHide: true });
  assert.equal(cli.status, 1); assert.ok(cli.stderr.includes('TERMINAL_REQUERIDA'));
  const argumento = spawnSync(process.execPath, ['dist/administracion/cli.js', '--password', secret], { encoding: 'utf8', windowsHide: true });
  assert.equal(argumento.status, 1); assert.ok(!`${argumento.stdout}${argumento.stderr}`.includes(secret));
});

test('validación, conexión local y ausencia de selección arbitraria de privilegios', () => {
  const input = { correoGlobal: 'fixture@example.invalid', contrasena: crearSecreto() };
  assert.equal(inicialSchema.safeParse(input).success, true);
  for (const extra of [{ permisos: ['*'] }, { rol: 'otro' }, { force: true }, { contrasena: 'corta' }]) assert.equal(inicialSchema.safeParse({ ...input, ...extra }).success, false);
  assert.throws(() => conexionInicial(process.env.TEST_APP_DATABASE_URL, 'aytana_test'));
  assert.throws(() => conexionInicial('postgresql://aytana_migrator:x@remoto.invalid/aytana_test', 'aytana_test'));
  assert.throws(() => conexionInicial('postgresql://aytana_migrator:x@localhost/aytana_dev', 'aytana_test'));
});

test('aprovisionamiento inicial real y bloqueo permanente del CLI (solo aytana_test)', async t => {
  const url = validarBaseLocal(process.env.TEST_DATABASE_URL, true);
  const admin = new pg.Client({ connectionString: url });
  const db = crearCliente(validarBaseLocal(process.env.TEST_APP_DATABASE_URL, true));
  const auth = new ServicioAutenticacion(db, 28800);
  const correoGlobal = `bootstrap-${randomUUID()}@example.invalid`, clave = crearSecreto();
  const input = { correoGlobal, contrasena: clave, empresa: { razonSocial: 'Fixture bootstrap', ruc: `27${String(BigInt('0x' + randomUUID().replaceAll('-', '').slice(0, 12)) % 1000000000n).padStart(9, '0')}`, moneda: 'PEN', zonaHoraria: 'America/Lima', nombreAdministrador: 'Administrador ficticio pendiente', correoAdministrador: `pendiente-${randomUUID()}@example.invalid` } };
  let creado;
  try {
    await admin.connect();
    const marker = await admin.query("SELECT id FROM evento_auditoria WHERE accion='bootstrap.inicial' AND empresa_id IS NULL");
    if (marker.rowCount) {
      await assert.rejects(aprovisionar(url, 'aytana_test', input), e => e.codigo === 'INICIALIZACION_CERRADA');
      t.diagnostic('Inicialización ya consumida: se verificó rechazo, no se repitió creación/login ni se borró auditoría.');
      return;
    }
    await t.test('rechaza duplicados y revierte creación parcial ante RUC duplicado', async () => {
      const id = randomUUID();
      await admin.query("INSERT INTO cuenta(id,correo,correo_canonico,estado) VALUES ($1,$2,$2,'pendiente')", [id, correoGlobal]);
      try { await assert.rejects(aprovisionar(url, 'aytana_test', input), e => e.codigo === 'DUPLICADO'); }
      finally { await admin.query('DELETE FROM cuenta WHERE id=$1', [id]); }
      const empresa = randomUUID();
      await admin.query('BEGIN'); await admin.query("SELECT set_config('app.empresa_id',$1,true)", [empresa]);
      await admin.query("INSERT INTO empresa(id,razon_social,ruc,estado,moneda,zona_horaria) VALUES ($1,'Fixture rollback',$2,'pendiente','PEN','America/Lima')", [empresa, input.empresa.ruc]); await admin.query('COMMIT');
      try {
        await assert.rejects(aprovisionar(url, 'aytana_test', input), e => e.codigo === 'DUPLICADO');
        assert.equal((await admin.query('SELECT id FROM cuenta WHERE correo_canonico=$1', [correoGlobal])).rowCount, 0);
        assert.equal((await admin.query("SELECT id FROM rol_global WHERE codigo='administrador_global_inicial'")).rowCount, 0);
        assert.equal((await admin.query("SELECT id FROM evento_auditoria WHERE accion='bootstrap.inicial'")).rowCount, 0);
      } finally {
        await admin.query('BEGIN'); await admin.query("SELECT set_config('app.empresa_id',$1,true)", [empresa]);
        await admin.query('DELETE FROM empresa WHERE id=$1', [empresa]); await admin.query('COMMIT');
      }
    });
    await t.test('dos intentos concurrentes: exactamente una inicialización', async () => {
      const results = await Promise.allSettled([aprovisionar(url, 'aytana_test', input), aprovisionar(url, 'aytana_test', input)]);
      assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
      assert.equal(results.filter(r => r.status === 'rejected' && r.reason.codigo === 'INICIALIZACION_CERRADA').length, 1);
      creado = results.find(r => r.status === 'fulfilled').value;
    });
    await t.test('cuenta global autentica sin empresa ni permisos funcionales', async () => {
      assert.ok(creado);
      const session = await auth.login({ correo: correoGlobal, contrasena: clave, ambito: 'global' }, randomUUID());
      assert.equal(session.usuario.cuentaId, creado.cuentaGlobalId); assert.equal(session.usuario.empresaId, null);
      assert.deepEqual(session.usuario.permisos, ['empresas.invitacion_inicial']);
      await assert.rejects(auth.enEmpresa(session.secreto, randomUUID(), 'no-concedido', async () => null), e => e.status === 403);
      await assert.rejects(auth.login({ correo: correoGlobal, contrasena: clave, ambito: 'empresarial' }, randomUUID()), e => e.status === 401);
      await auth.logout(session.secreto, randomUUID());
    });
    await t.test('empresa y membresía pendientes, cuenta separada sin credencial y auditoría', async () => {
      await admin.query('BEGIN'); await admin.query("SELECT set_config('app.empresa_id',$1,true)", [creado.empresaPendienteId]);
      try {
        const { rows: [m] } = await admin.query('SELECT m.*,e.estado AS estado_empresa,c.estado AS estado_cuenta FROM membresia m JOIN empresa e ON e.id=m.empresa_id JOIN cuenta c ON c.id=m.cuenta_id WHERE m.empresa_id=$1', [creado.empresaPendienteId]);
        assert.equal(m.estado, 'pendiente'); assert.equal(m.estado_empresa, 'pendiente'); assert.equal(m.estado_cuenta, 'pendiente');
        assert.equal(m.administrador_inicial, true); assert.notEqual(m.cuenta_id, creado.cuentaGlobalId);
        assert.equal((await admin.query('SELECT 1 FROM credencial WHERE cuenta_id=$1', [m.cuenta_id])).rowCount, 0);
        assert.equal((await admin.query('SELECT 1 FROM cuenta_rol_global WHERE cuenta_id=$1', [m.cuenta_id])).rowCount, 0);
        assert.equal((await admin.query('SELECT 1 FROM rol_empresarial_permiso WHERE empresa_id=$1', [m.empresa_id])).rowCount, 0);
        assert.equal((await admin.query("SELECT 1 FROM evento_auditoria WHERE accion='bootstrap.empresa_pendiente' AND empresa_id=$1", [m.empresa_id])).rowCount, 1);
        const event = await admin.query("SELECT detalle FROM evento_auditoria WHERE accion='bootstrap.inicial'");
        assert.equal(event.rowCount, 1); assert.ok(!JSON.stringify(event.rows).includes(clave));
      } finally { await admin.query('ROLLBACK'); }
      await assert.rejects(auth.login({ correo: input.empresa.correoAdministrador, contrasena: clave, ambito: 'empresarial' }, randomUUID()), e => e.status === 401);
    });
    await t.test('repetición bloqueada incluso después de desactivar al administrador', async () => {
      await admin.query("UPDATE cuenta SET estado='desactivada',desactivada_en=clock_timestamp() WHERE id=$1", [creado.cuentaGlobalId]);
      await assert.rejects(aprovisionar(url, 'aytana_test', { ...input, correoGlobal: `otro-${randomUUID()}@example.invalid` }), e => e.codigo === 'INICIALIZACION_CERRADA');
      assert.equal((await admin.query("SELECT 1 FROM evento_auditoria WHERE accion='bootstrap.inicial'")).rowCount, 1);
    });
  } finally {
    await admin.query('ROLLBACK').catch(() => {});
    if (creado) {
      await admin.query("UPDATE cuenta SET estado='desactivada',desactivada_en=clock_timestamp() WHERE id=$1", [creado.cuentaGlobalId]);
      await admin.query('UPDATE sesion SET revocada_en=clock_timestamp() WHERE cuenta_id=$1 AND revocada_en IS NULL', [creado.cuentaGlobalId]);
    }
    await db.$disconnect(); await admin.end();
  }
});
