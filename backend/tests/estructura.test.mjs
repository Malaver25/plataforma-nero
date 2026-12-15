import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import pg from 'pg';
import { cargarEntorno, validarBaseLocal } from '../scripts/local-url.mjs';
cargarEntorno();
test('estructura, migraciones, índices y políticas reales en aytana_test', { skip: !process.env.TEST_DATABASE_URL }, async t => {
  const models = [...readFileSync('prisma/schema.prisma', 'utf8').matchAll(/^model (\w+) {/gm)].map(m => m[1]).sort();
  assert.equal(models.length, 20);
  const dirs = readdirSync('prisma/migrations').filter(n => /^\d/.test(n)).sort();
  const sql = dirs.map(d => readFileSync(`prisma/migrations/${d}/migration.sql`, 'utf8')).join('\n');
  const constraints = [...sql.matchAll(/(?:CONSTRAINT|ADD CONSTRAINT) "([^"]+)"/g)].map(m => m[1]);
  const indices = [...sql.matchAll(/CREATE (?:UNIQUE )?INDEX (?:"([^"]+)"|(\w+))/g)].map(m => m[1] ?? m[2]);
  const rls = [...sql.matchAll(/ALTER TABLE "([^"]+)" ENABLE ROW LEVEL SECURITY/g)].map(m => m[1]).sort();
  for (const key of ['TEST_DATABASE_URL']) await t.test(key, async () => {
    const client = new pg.Client({ connectionString: validarBaseLocal(process.env[key], key === 'TEST_DATABASE_URL') });
    try {
      await client.connect();
      const q = sql => client.query(sql).then(r => r.rows);
      const version = await q('SHOW server_version');
      t.diagnostic(`PostgreSQL ${version[0].server_version}`);
      const tables = await q("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename <> '_prisma_migrations' ORDER BY tablename");
      assert.deepEqual(tables.map(r => r.tablename), models);
      const history = await q('SELECT migration_name,finished_at,rolled_back_at,checksum FROM _prisma_migrations ORDER BY migration_name');
      assert.ok(history.every(r => r.finished_at || r.rolled_back_at), 'No debe haber migraciones fallidas sin resolver');
      const applied = history.filter(r => !r.rolled_back_at);
      assert.deepEqual(applied.map(r => r.migration_name), dirs);
      assert.ok(applied.every(r => r.finished_at));
      for (const row of applied) {
        const checksum = createHash('sha256').update(readFileSync(`prisma/migrations/${row.migration_name}/migration.sql`)).digest('hex');
        assert.equal(row.checksum, checksum, 'No modificar migraciones ya aplicadas');
      }
      const actualConstraints = await q("SELECT conname,convalidated FROM pg_constraint WHERE connamespace='public'::regnamespace");
      for (const name of constraints) assert.ok(actualConstraints.some(r => r.conname === name && r.convalidated), name);
      const actualIndices = await q("SELECT c.relname,i.indisvalid FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid WHERE c.relnamespace='public'::regnamespace");
      for (const name of indices) assert.ok(actualIndices.some(r => r.relname === name && r.indisvalid), name);
      const protectedTables = await q("SELECT relname,relforcerowsecurity FROM pg_class WHERE relnamespace='public'::regnamespace AND relrowsecurity ORDER BY relname");
      assert.deepEqual(protectedTables.map(r => r.relname), rls);
      assert.ok(protectedTables.every(r => r.relforcerowsecurity));
      const policies = await q("SELECT tablename,policyname,qual,with_check,roles FROM pg_policies WHERE schemaname='public'");
      assert.equal(policies.length, [...sql.matchAll(/CREATE POLICY /g)].length - [...sql.matchAll(/DROP POLICY /g)].length);
      assert.ok(!policies.some(p => p.policyname.startsWith('iniciales_')));
      assert.ok(policies.filter(r => r.policyname === 'empresa_aislada').every(r => r.qual.includes('app.empresa_id') && r.with_check.includes('app.empresa_id')));
      assert.equal(policies.filter(r => r.policyname === 'empresa_aislada').length, 12);
      for (const p of policies.filter(r => r.policyname !== 'empresa_aislada')) {
        if (p.policyname === 'catalogo_administrativo') {
          assert.equal(String(p.roles), '{aytana_migrator}');
          assert.ok(p.qual.includes('empresas.consultar') && p.qual.includes('app.catalogo_sesion_hash'));
        } else if (p.policyname === 'identidad_mantenimiento') {
          assert.equal(String(p.roles), '{aytana_migrator}');
          assert.equal(p.qual, 'true'); assert.equal(p.with_check, 'true');
        } else if (p.policyname.startsWith('bootstrap_')) {
          assert.ok(String(p.roles).includes('aytana_migrator') && !String(p.roles).includes('aytana_app'));
          assert.ok((p.qual ?? p.with_check).includes('bootstrap.inicial'));
        } else if (p.policyname === 'invitacion_secreto') {
          assert.ok(String(p.roles).includes('aytana_migrator') && !String(p.roles).includes('aytana_app'));
          assert.ok(p.qual.includes('app.invitacion_hash'));
        } else if (['recuperacion_operacion','auditoria_recuperacion'].includes(p.policyname)) {
          assert.ok(String(p.roles).includes('aytana_migrator') && !String(p.roles).includes('aytana_app'));
          assert.ok((p.qual ?? p.with_check).includes('app.recuperacion_cuenta'));
        } else assert.ok((p.qual ?? p.with_check).includes('app.cuenta_id'));
      }
      const roles = await q("SELECT rolname,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolname IN ('aytana_app','aytana_migrator')");
      assert.equal(roles.length, 2);
      assert.ok(roles.every(r => !r.rolsuper && !r.rolcreatedb && !r.rolcreaterole && !r.rolreplication && !r.rolbypassrls));
      const owners = await q("SELECT tablename,tableowner FROM pg_tables WHERE schemaname='public'");
      assert.ok(owners.every(r => r.tableowner === 'aytana_migrator'));
      const memberships = await q("SELECT 1 FROM pg_auth_members WHERE member IN (SELECT oid FROM pg_roles WHERE rolname IN ('aytana_app','aytana_migrator'))");
      assert.equal(memberships.length, 0);
      const grants = await q("SELECT table_name,privilege_type FROM information_schema.role_table_grants WHERE grantee='aytana_app' AND table_schema='public'");
      const lecturas = [...new Set([...rls.filter(n => !['invitacion','recuperacion_contrasena'].includes(n)), 'cuenta','credencial','sesion','cuenta_rol_global','rol_global','rol_global_permiso','permiso'])];
      const expected = [...lecturas.map(n => `${n}:SELECT`), 'sesion:INSERT', 'evento_auditoria:INSERT'].sort();
      assert.deepEqual(grants.map(r => `${r.table_name}:${r.privilege_type}`).sort(), expected);
      const columnas = await q("SELECT has_column_privilege('aytana_app','sesion','revocada_en','UPDATE') AS revocar,has_column_privilege('aytana_app','sesion','expira_en','UPDATE') AS extender");
      assert.equal(columnas[0].revocar, true); assert.equal(columnas[0].extender, false);
      const schemaAccess = await q("SELECT has_schema_privilege('aytana_app','public','CREATE') AS crear,has_database_privilege('aytana_app',current_database(),'TEMP') AS temporal");
      assert.equal(schemaAccess[0].crear, false); assert.equal(schemaAccess[0].temporal, false);
      const triggers = await q("SELECT c.relname,t.tgname,t.tgenabled FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE c.relnamespace='public'::regnamespace AND NOT t.tgisinternal");
      for (const match of sql.matchAll(/CREATE TRIGGER (\w+) BEFORE .*? ON "?(\w+)"? FOR EACH/g)) {
        assert.ok(triggers.some(r => r.relname === match[2] && r.tgname === match[1] && r.tgenabled === 'O'), `${match[2]}.${match[1]}`);
      }
      t.diagnostic(`20 tablas; ${constraints.length} restricciones y ${indices.length} índices declarados; ${policies.length} políticas RLS.`);
    } finally { await client.end(); }
  });
});
