import test from 'node:test';
import assert from 'node:assert/strict';
import { leerConfiguracion } from '../dist/config.js';
import { EntregaSmtp } from '../dist/correo/smtp.js';
import { EntregaMemoria } from '../dist/dominios/invitaciones/entrega.js';

test('Mailpit exige entorno, buzón, servidor, orígenes y base locales compatibles', () => {
  const base = { NODE_ENV: 'development', MAIL_DELIVERY: 'mailpit', APP_DATABASE_URL: 'postgresql://aytana_app@localhost/aytana_dev' };
  const local = leerConfiguracion(base);
  assert.ok(local.mailpit);
  assert.throws(() => new EntregaMemoria(local));
  for (const cambio of [
    { NODE_ENV: 'production', CORS_ORIGINS: 'https://localhost' }, { NODE_ENV: undefined },
    { NODE_ENV: 'test' }, { MAIL_DELIVERY: 'off' }, { SMTP_HOST: 'example.invalid' },
    { ACTIVATION_BASE_URL: 'https://example.invalid' }, { ACTIVATION_BASE_URL: 'http://localhost:3000/?x' },
    { SMTP_PORT: '0' }, { SMTP_FROM: 'otro@example.invalid' }, { HOST: '0.0.0.0' },
    { CORS_ORIGINS: 'https://example.invalid' }, { APP_DATABASE_URL: base.APP_DATABASE_URL + '?host=otro' },
    { APP_DATABASE_URL: base.APP_DATABASE_URL.replace('localhost', 'example.invalid') },
  ]) {
    const config = leerConfiguracion({ ...base, ...cambio });
    assert.ok(!config.mailpit);
    assert.throws(() => new EntregaSmtp(config));
  }
});
