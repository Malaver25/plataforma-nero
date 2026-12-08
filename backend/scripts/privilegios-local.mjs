// Permisos explícitos para esta etapa sin endpoints. No conceder DDL ni acceso a secretos.
import pg from 'pg';
import { cargarEntorno, validarBaseLocal } from './local-url.mjs';
cargarEntorno();
for (const name of ['DATABASE_URL', 'TEST_DATABASE_URL']) {
  const connectionString = validarBaseLocal(process.env[name], name === 'TEST_DATABASE_URL');
  if (new URL(connectionString).username !== 'aytana_migrator') throw new Error('Se requiere aytana_migrator.');
  const client = new pg.Client({ connectionString });
  try {
    await client.connect();
    await client.query(`BEGIN;
      REVOKE ALL ON ALL TABLES IN SCHEMA public FROM aytana_app;
      REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM aytana_app;
      REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM aytana_app;
      ALTER DEFAULT PRIVILEGES FOR ROLE aytana_migrator IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
      GRANT SELECT ON empresa,sede,proceso,puesto,puesto_proceso,persona,membresia,
        rol_empresarial,rol_empresarial_permiso,archivo,evento_auditoria TO aytana_app;
      GRANT SELECT ON cuenta,credencial,sesion,cuenta_rol_global,rol_global,rol_global_permiso,permiso TO aytana_app;
      GRANT INSERT ON sesion,evento_auditoria TO aytana_app;
      GRANT UPDATE(revocada_en) ON sesion TO aytana_app;
      COMMIT;`);
    console.log(`${new URL(connectionString).pathname.slice(1)}: lectura y permisos específicos de autenticación; sin DDL ni CRUD empresarial.`);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw new Error(`No se completaron privilegios (${error.code ?? 'conexión'}).`);
  } finally { await client.end(); }
}
