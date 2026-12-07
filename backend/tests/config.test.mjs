import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarBaseLocal } from '../scripts/local-url.mjs';
import { duraciones } from '../src/config.ts';

test('duraciones iniciales y rechazo de valores inválidos', () => {
  assert.deepEqual(duraciones.parse({}), { SESSION_TTL_SECONDS: 28800, RECOVERY_TTL_SECONDS: 1800, INVITATION_TTL_SECONDS: 172800 });
  assert.equal(duraciones.safeParse({ SESSION_TTL_SECONDS: 0 }).success, false);
});

test('bloquea destinos remotos, otras bases y parámetros que cambian el host', () => {
  for (const url of [undefined, 'postgresql://servidor/aytana_dev',
    'postgresql://127.0.0.1/produccion', 'postgresql://127.0.0.1/aytana_dev?host=remoto',
    'postgresql://127.0.0.1/aytana_dev?options=algo', 'https://localhost/aytana_dev']) {
    assert.throws(() => validarBaseLocal(url));
  }
  assert.throws(() => validarBaseLocal('postgresql://localhost/aytana_dev', true));
  assert.equal(new URL(validarBaseLocal('postgresql://localhost/aytana_test?schema=public', true)).hostname, 'localhost');
});
