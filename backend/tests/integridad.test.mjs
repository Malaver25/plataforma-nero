// Requiere migraciones aplicadas a aytana_test. Solo fixtures ficticias; rollback al terminar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, randomBytes } from 'node:crypto';
import pg from 'pg';
import { cargarEntorno, validarBaseLocal } from '../scripts/local-url.mjs';

cargarEntorno();
test('integridad del núcleo en PostgreSQL local real', { skip: !process.env.TEST_DATABASE_URL && 'Falta TEST_DATABASE_URL: no se comprobó PostgreSQL real.' }, async t => {
  const connectionString = validarBaseLocal(process.env.TEST_DATABASE_URL, true);
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 5000 });
  await client.connect();
  const q = (sql, args) => client.query(sql, args);
  const empresa = async id => q("SELECT set_config('app.empresa_id',$1,true)", [id]);
  const a = randomUUID(), b = randomUUID(), cuenta = randomUUID(), otra = randomUUID();
  const pa = randomUUID(), pb = randomUUID(), ra = randomUUID(), rb = randomUUID(), ma = randomUUID();
  const expectError = async (sql, args, code) => {
    await q('SAVEPOINT rechazo');
    try { await assert.rejects(q(sql, args), e => e.code === code); }
    finally { await q('ROLLBACK TO SAVEPOINT rechazo'); await q('RELEASE SAVEPOINT rechazo'); }
  };
  try {
    await q('BEGIN');
    const suffix = randomUUID();
    for (const [id, correo] of [[cuenta, `cuenta-${suffix}@example.invalid`], [otra, `otra-${suffix}@example.invalid`]]) {
      await q("INSERT INTO cuenta(id,correo,correo_canonico,estado) VALUES ($1,$2,$2,'activa')", [id, correo]);
    }
    for (const [e, persona, rol, ruc] of [[a, pa, ra, '29000000001'], [b, pb, rb, '29000000002']]) {
      await empresa(e);
      await q("INSERT INTO empresa(id,razon_social,ruc,estado,moneda,zona_horaria) VALUES ($1,'Fixture prueba',$2,'activa','PEN','America/Lima')", [e, ruc]);
      await q("INSERT INTO persona(id,empresa_id,nombre,estado) VALUES ($1,$2,'Persona ficticia','activa')", [persona, e]);
      await q("INSERT INTO rol_empresarial(id,empresa_id,codigo,nombre) VALUES ($1,$2,'admin-test','Rol de prueba')", [rol, e]);
    }
    await empresa(a);
    await q("INSERT INTO membresia(id,empresa_id,cuenta_id,persona_id,rol_empresarial_id,estado,activada_en) VALUES ($1,$2,$3,$4,$5,'activa',CURRENT_TIMESTAMP)", [ma, a, cuenta, pa, ra]);
    await t.test('unicidad de correo canónico', () => expectError("INSERT INTO cuenta(id,correo,correo_canonico,estado) SELECT $1,correo,correo_canonico,'activa' FROM cuenta WHERE id=$2", [randomUUID(), cuenta], '23505'));
    await t.test('referencia de persona y rol de otra empresa rechazada', async () => {
      await expectError("INSERT INTO membresia(id,empresa_id,cuenta_id,persona_id,rol_empresarial_id,estado) VALUES ($1,$2,$3,$4,$5,'pendiente')", [randomUUID(), a, otra, pb, ra], '23503');
      await expectError("INSERT INTO invitacion(id,empresa_id,persona_id,rol_empresarial_id,correo_canonico,secreto_hash,creada_por_cuenta_id,expira_en) VALUES ($1,$2,$3,$4,'demo@example.invalid',$5,$6,CURRENT_TIMESTAMP+interval '48 hours')", [randomUUID(), a, pa, rb, randomBytes(32), cuenta], '23503');
    });
    await t.test('una membresía activa por cuenta, inactiva conservada', async () => {
      await empresa(b);
      const sql = "INSERT INTO membresia(id,empresa_id,cuenta_id,persona_id,rol_empresarial_id,estado,activada_en,desactivada_en) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)";
      await expectError(sql, [randomUUID(), b, cuenta, pb, rb, 'activa', new Date(), null], '23505');
      await q(sql, [randomUUID(), b, cuenta, pb, rb, 'inactiva', null, new Date()]);
      await empresa(a);
    });
    await t.test('no intercambiar permisos globales y empresariales', async () => {
      const permiso = randomUUID(), rol = randomUUID();
      await q("INSERT INTO permiso(id,codigo,ambito,recurso,accion,descripcion) VALUES ($1,$2,'empresarial','prueba','leer','Fixture')", [permiso, suffix]);
      await q("INSERT INTO rol_global(id,codigo,nombre) VALUES ($1,$2,'Fixture')", [rol, suffix]);
      await expectError('INSERT INTO rol_global_permiso(rol_global_id,permiso_id) VALUES ($1,$2)', [rol, permiso], '23503');
      await expectError("INSERT INTO rol_empresarial_permiso(empresa_id,rol_empresarial_id,permiso_id,ambito) VALUES ($1,$2,$3,'global')", [a, ra, permiso], '23514');
    });
    await t.test('sesión coherente con ámbito, cuenta, hash y caducidad', async () => {
      const sql = 'INSERT INTO sesion(id,cuenta_id,membresia_id,ambito,secreto_hash,expira_en) VALUES ($1,$2,$3,$4,$5,$6)';
      const fin = new Date(Date.now() + 8 * 3600000);
      await expectError(sql, [randomUUID(), cuenta, null, 'empresarial', randomBytes(32), fin], '23514');
      await expectError(sql, [randomUUID(), otra, ma, 'empresarial', randomBytes(32), fin], '23503');
      await expectError(sql, [randomUUID(), cuenta, ma, 'empresarial', randomBytes(4), fin], '23514');
      await expectError(sql, [randomUUID(), cuenta, ma, 'empresarial', randomBytes(32), new Date(0)], '23514');
      await q(sql, [randomUUID(), cuenta, ma, 'empresarial', randomBytes(32), fin]);
    });
    await t.test('recuperación y consumo único irrevocable', async () => {
      await q("SELECT set_config('app.recuperacion_cuenta',$1,true)", [cuenta]);
      const id = randomUUID();
      await q("INSERT INTO recuperacion_contrasena(id,cuenta_id,secreto_hash,expira_en) VALUES ($1,$2,$3,CURRENT_TIMESTAMP+interval '30 minutes')", [id, cuenta, randomBytes(32)]);
      await expectError('UPDATE recuperacion_contrasena SET expira_en=creada_en WHERE id=$1', [id], '23514');
      await q('UPDATE recuperacion_contrasena SET consumida_en=CURRENT_TIMESTAMP WHERE id=$1', [id]);
      await expectError('UPDATE recuperacion_contrasena SET consumida_en=NULL WHERE id=$1', [id], '23514');
      await expectError('UPDATE recuperacion_contrasena SET revocada_en=CURRENT_TIMESTAMP WHERE id=$1', [id], '23514');
    });
    await t.test('invitación: consumidor obligatorio y secreto no reutilizable', async () => {
      const id = randomUUID();
      await q("INSERT INTO invitacion(id,empresa_id,persona_id,rol_empresarial_id,correo_canonico,secreto_hash,creada_por_cuenta_id,expira_en) VALUES ($1,$2,$3,$4,'fixture@example.invalid',$5,$6,CURRENT_TIMESTAMP+interval '48 hours')", [id, a, pa, ra, randomBytes(32), cuenta]);
      await expectError('UPDATE invitacion SET consumida_en=CURRENT_TIMESTAMP WHERE id=$1', [id], '23514');
      await q('UPDATE invitacion SET consumida_en=CURRENT_TIMESTAMP,consumida_por_cuenta_id=$2 WHERE id=$1', [id, cuenta]);
      await expectError('UPDATE invitacion SET consumida_en=NULL,consumida_por_cuenta_id=NULL WHERE id=$1', [id], '23514');
    });
    await t.test('auditoría inmutable', async () => {
      const id = randomUUID();
      await q("INSERT INTO evento_auditoria(id,empresa_id,actor_cuenta_id,actor_membresia_id,accion,resultado,correlacion_id) VALUES ($1,$2,$3,$4,'prueba','exito',$5)", [id, a, cuenta, ma, randomUUID()]);
      await expectError('DELETE FROM evento_auditoria WHERE id=$1', [id], '23514');
    });
    await t.test('RLS no filtra datos ajenos ni permite acceso sin contexto', async st => {
      const { rows: [role] } = await q('SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user');
      if (role.rolsuper || role.rolbypassrls) { st.skip('Repetir con rol sin superusuario/BYPASSRLS; no se acredita RLS con este rol.'); return; }
      await empresa(a);
      assert.equal((await q('SELECT id FROM persona WHERE id=$1', [pb])).rowCount, 0);
      await empresa('');
      assert.equal((await q('SELECT id FROM persona')).rowCount, 0);
    });
  } finally { await q('ROLLBACK'); await client.end(); }
});
