import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';
import { cargarEntorno, validarBaseLocal } from '../scripts/local-url.mjs';
cargarEntorno();
test('concurrencia y aislamiento con conexiones independientes', { skip: !process.env.TEST_DATABASE_URL || !process.env.TEST_APP_DATABASE_URL }, async t => {
  const connectionString = validarBaseLocal(process.env.TEST_DATABASE_URL, true);
  const appUrl = validarBaseLocal(process.env.TEST_APP_DATABASE_URL, true);
  assert.equal(new URL(appUrl).username, 'aytana_app');
  const admin = new pg.Client({ connectionString });
  const first = new pg.Client({ connectionString });
  const second = new pg.Client({ connectionString });
  const app = new pg.Client({ connectionString: appUrl });
  const clients = [admin, first, second, app];
  const account = randomUUID(), token = randomUUID();
  const tenants = [0, 1].map(() => ({ id: randomUUID(), person: randomUUID(), role: randomUUID(), member: randomUUID(), site: randomUUID() }));
  const processes = [randomUUID(), randomUUID()];
  const context = (client, id) => client.query("SELECT set_config('app.empresa_id',$1,true)", [id]);
  let initialized = false;
  const race = async (a, b) => {
    await first.query('BEGIN'); await second.query('BEGIN');
    await first.query("SET LOCAL statement_timeout='5s'"); await second.query("SET LOCAL statement_timeout='5s'");
    await context(first, tenants[0].id); await context(second, tenants[1].id);
    try {
      await a();
      const pending = b().then(result => ({ result }), error => ({ error }));
      let locked = false;
      for (let i = 0; i < 100; i++) {
        const { rows } = await admin.query("SELECT wait_event_type FROM pg_stat_activity WHERE pid=$1", [second.processID]);
        if (rows[0]?.wait_event_type === 'Lock') { locked = true; break; }
        await delay(20);
      }
      await first.query('COMMIT');
      const outcome = await pending;
      assert.ok(locked, 'La segunda conexión debe competir por un bloqueo real');
      return outcome;
    } finally {
      await first.query('ROLLBACK'); await second.query('ROLLBACK');
    }
  };
  try {
    for (const client of clients) await client.connect();
    await admin.query('BEGIN');
    await admin.query("INSERT INTO cuenta(id,correo,correo_canonico,estado) VALUES ($1,$2,$2,'activa')", [account, `${account}@example.invalid`]);
    for (const e of tenants) {
      await context(admin, e.id);
      const ruc = `29${String(randomBytes(4).readUInt32BE()).padStart(9, '0').slice(-9)}`;
      await admin.query("INSERT INTO empresa(id,razon_social,ruc,estado,moneda,zona_horaria) VALUES ($1,'Fixture concurrente',$2,'activa','PEN','America/Lima')", [e.id, ruc]);
      await admin.query("INSERT INTO persona(id,empresa_id,nombre,estado) VALUES ($1,$2,'Fixture','activa')", [e.person, e.id]);
      await admin.query("INSERT INTO rol_empresarial(id,empresa_id,codigo,nombre) VALUES ($1,$2,'fixture','Fixture')", [e.role, e.id]);
      await admin.query("INSERT INTO sede(id,empresa_id,denominacion) VALUES ($1,$2,'Fixture')", [e.site, e.id]);
    }
    await context(admin, tenants[0].id);
    for (const id of processes) await admin.query("INSERT INTO proceso(id,empresa_id,sede_id,nombre,tipo) VALUES ($1,$2,$3,$4,'operativo')", [id, tenants[0].id, tenants[0].site, 'Fixture '+id]);
    await admin.query("SELECT set_config('app.recuperacion_cuenta',$1,true)", [account]);
    await admin.query("INSERT INTO recuperacion_contrasena(id,cuenta_id,secreto_hash,expira_en) VALUES ($1,$2,$3,CURRENT_TIMESTAMP+interval '30 minutes')", [token, account, randomBytes(32)]);
    await admin.query('COMMIT'); initialized = true;
    await t.test('dos altas simultáneas no generan dos membresías activas', async () => {
      const insert = (client, e) => client.query("INSERT INTO membresia(id,empresa_id,cuenta_id,persona_id,rol_empresarial_id,estado,activada_en) VALUES ($1,$2,$3,$4,$5,'activa',CURRENT_TIMESTAMP)", [e.member, e.id, account, e.person, e.role]);
      const result = await race(() => insert(first, tenants[0]), () => insert(second, tenants[1]));
      assert.equal(result.error?.code, '23505');
    });
    await t.test('consumo concurrente condicional de un secreto: una sola fila', async () => {
      const consume = async client => {
        await client.query("SELECT set_config('app.recuperacion_cuenta',$1,true)", [account]);
        return client.query('UPDATE recuperacion_contrasena SET consumida_en=clock_timestamp() WHERE id=$1 AND consumida_en IS NULL AND revocada_en IS NULL AND expira_en>clock_timestamp()', [token]);
      };
      const result = await race(async () => assert.equal((await consume(first)).rowCount, 1), () => consume(second));
      assert.ifError(result.error); assert.equal(result.result.rowCount, 0);
    });
    await t.test('jerarquías concurrentes no forman ciclos en READ COMMITTED', async () => {
      const result = await race(
        () => first.query('UPDATE proceso SET padre_id=$2 WHERE id=$1', processes),
        async () => { await context(second, tenants[0].id); return second.query('UPDATE proceso SET padre_id=$2 WHERE id=$1', [...processes].reverse()); },
      );
      assert.equal(result.error?.code, '23514');
    });
    await t.test('rol app real: RLS, contexto transaccional y privilegios mínimos', async () => {
      const { rows: [role] } = await app.query('SELECT current_user AS nombre,rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user');
      assert.equal(role.nombre, 'aytana_app'); assert.equal(role.rolsuper, false); assert.equal(role.rolbypassrls, false);
      assert.equal((await app.query('SELECT id FROM persona')).rowCount, 0);
      await app.query('BEGIN'); await context(app, tenants[0].id);
      assert.equal((await app.query('SELECT id FROM persona WHERE id=$1', [tenants[0].person])).rowCount, 1);
      assert.equal((await app.query('SELECT id FROM persona WHERE id=$1', [tenants[1].person])).rowCount, 0);
      await app.query('COMMIT');
      assert.equal((await app.query('SELECT id FROM persona')).rowCount, 0);
      for (const sql of ['DELETE FROM credencial','DELETE FROM sesion','SELECT * FROM _prisma_migrations', 'CREATE TABLE public.no_autorizado(id int)', 'SET ROLE aytana_migrator', 'DELETE FROM persona']) {
        await app.query('BEGIN');
        try { await assert.rejects(app.query(sql), e => e.code === '42501'); }
        finally { await app.query('ROLLBACK'); }
      }
    });
    await t.test('RLS rechaza insertar otra empresa incluso como propietario FORCE', async () => {
      await admin.query('BEGIN'); await context(admin, tenants[0].id);
      try { await assert.rejects(admin.query("INSERT INTO persona(id,empresa_id,nombre,estado) VALUES ($1,$2,'No debe guardarse','activa')", [randomUUID(), tenants[1].id]), e => e.code === '42501'); }
      finally { await admin.query('ROLLBACK'); }
    });
    await t.test('app no desactiva RLS, altera estructura ni modifica auditoría', async () => {
      for (const sql of [
        'ALTER TABLE persona DISABLE ROW LEVEL SECURITY',
        'ALTER TABLE persona ADD COLUMN no_autorizada text',
        'DROP TABLE evento_auditoria',
        'ALTER TABLE evento_auditoria DISABLE TRIGGER ALL',
        "UPDATE evento_auditoria SET accion='alterada'",
        'DELETE FROM evento_auditoria',
        'TRUNCATE evento_auditoria',
      ]) {
        await app.query('BEGIN'); await context(app, tenants[0].id);
        try { await assert.rejects(app.query(sql), e => e.code === '42501'); }
        finally { await app.query('ROLLBACK'); }
      }
      await app.query('BEGIN'); await context(app, tenants[0].id);
      try {
        await app.query('SET LOCAL row_security=off');
        await assert.rejects(app.query('SELECT id FROM persona'), e => e.code === '42501');
      } finally { await app.query('ROLLBACK'); }
    });
    await t.test('pool reutiliza conexión sin filtrar contexto tras commit, rollback o error', async () => {
      const pool = new pg.Pool({ connectionString: appUrl, max: 1 });
      let pid;
      try {
        for (const [index, finish] of [[0, 'COMMIT'], [1, 'ROLLBACK'], [0, 'ERROR']]) {
          const client = await pool.connect();
          try {
            pid ??= client.processID;
            assert.equal(client.processID, pid, 'Se debe reutilizar la misma conexión física');
            assert.equal((await client.query('SELECT id FROM persona')).rowCount, 0);
            await client.query('BEGIN'); await context(client, tenants[index].id);
            assert.deepEqual((await client.query('SELECT id FROM persona WHERE id=ANY($1::uuid[])', [tenants.map(e => e.person)])).rows.map(r => r.id), [tenants[index].person]);
            if (finish === 'ERROR') {
              await assert.rejects(client.query('SELECT 1/0'), e => e.code === '22012');
              await client.query('ROLLBACK');
            } else await client.query(finish);
          } finally { await client.query('ROLLBACK'); client.release(); }
        }
        const reused = await pool.connect();
        try {
          assert.equal(reused.processID, pid);
          assert.equal((await reused.query('SELECT id FROM persona')).rowCount, 0);
        } finally { reused.release(); }
      } finally { await pool.end(); }
    });
  } finally {
    await Promise.allSettled(clients.map(c => c.query('ROLLBACK')));
    if (initialized) {
      await admin.query('BEGIN');
      await admin.query("SELECT set_config('app.recuperacion_cuenta',$1,true)", [account]);
      await admin.query('DELETE FROM recuperacion_contrasena WHERE id=$1', [token]);
      for (const e of tenants) {
        await context(admin, e.id);
        await admin.query('DELETE FROM membresia WHERE id=$1', [e.member]);
        await admin.query('UPDATE proceso SET padre_id=NULL WHERE id=ANY($1::uuid[])', [processes]);
        await admin.query('DELETE FROM proceso WHERE id=ANY($1::uuid[])', [processes]);
        await admin.query('DELETE FROM sede WHERE id=$1', [e.site]);
        await admin.query('DELETE FROM persona WHERE id=$1', [e.person]);
        await admin.query('DELETE FROM rol_empresarial WHERE id=$1', [e.role]);
        await admin.query('DELETE FROM empresa WHERE id=$1', [e.id]);
      }
      await admin.query('DELETE FROM cuenta WHERE id=$1', [account]);
      await admin.query('COMMIT');
    }
    await Promise.allSettled(clients.map(c => c.end()));
  }
});
