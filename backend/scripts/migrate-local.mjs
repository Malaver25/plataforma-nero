import { execFileSync } from 'node:child_process';
import { cargarEntorno, validarBaseLocal } from './local-url.mjs';

cargarEntorno();
const connectionString = validarBaseLocal(process.argv.includes('--test') ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL, process.argv.includes('--test'));
if (new URL(connectionString).username !== 'aytana_migrator') throw new Error('Las migraciones requieren aytana_migrator.');
execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
  stdio: 'inherit', windowsHide: true, env: { ...process.env, DATABASE_URL: connectionString },
});
