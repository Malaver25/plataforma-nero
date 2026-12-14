import { z } from "zod";

export const duraciones = z.object({
  SESSION_TTL_SECONDS: z.coerce.number().int().positive().default(28800),
  RECOVERY_TTL_SECONDS: z.coerce.number().int().positive().default(1800),
  INVITATION_TTL_SECONDS: z.coerce.number().int().positive().default(172800),
});

const entorno = duraciones.extend({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().default('127.0.0.1'),
  APP_DATABASE_URL: z.string().url().refine(value => {
    const url = new URL(value);
    return ['postgres:', 'postgresql:'].includes(url.protocol) && url.username === 'aytana_app';
  }),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(600),
  OPERATION_WINDOW_MS: z.coerce.number().int().positive().default(60000),
  SESSION_IP_MAX: z.coerce.number().int().positive().default(600),
  SESSION_READ_MAX: z.coerce.number().int().positive().default(60),
  COMPANY_READ_MAX: z.coerce.number().int().positive().default(120),
  COMPANY_CREATE_MAX: z.coerce.number().int().positive().default(20),
  LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  RECOVERY_RATE_LIMIT_IP_MAX: z.coerce.number().int().positive().default(10),
  RECOVERY_RATE_LIMIT_ACCOUNT_MAX: z.coerce.number().int().positive().default(10),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
});
const mailpit = z.object({
  MAIL_DELIVERY: z.literal('mailpit'),
  ACTIVATION_BASE_URL: z.url().default('http://localhost:3000'),
  SMTP_HOST: z.literal('127.0.0.1').default('127.0.0.1'),
  SMTP_PORT: z.coerce.number().int().min(1024).max(65535).default(1025),
  SMTP_FROM: z.email().regex(/@aytana\.test$/).default('avisos@aytana.test'),
});

export function leerConfiguracion(input: NodeJS.ProcessEnv = process.env) {
  const parsed = entorno.safeParse(input);
  if (!parsed.success) throw new Error('Configuración backend inválida; revisar variables locales sin imprimir secretos.');
  const origins = parsed.data.CORS_ORIGINS.split(',').map(value => value.trim());
  if (!origins.length || origins.some(value => {
    try { const url = new URL(value); return url.origin !== value || !['http:', 'https:'].includes(url.protocol) || (parsed.data.NODE_ENV === 'production' && url.protocol !== 'https:'); }
    catch { return true; }
  })) throw new Error('CORS_ORIGINS debe contener orígenes explícitos válidos.');
  // Una configuración de correo ausente o incompatible deja el flujo cerrado (503).
  const smtp = mailpit.safeParse(input);
  const db = new URL(parsed.data.APP_DATABASE_URL);
  const locales = ['127.0.0.1', 'localhost', '[::1]'];
  const local = locales.includes(parsed.data.HOST) && locales.includes(db.hostname)
    && !db.hash && [...db.searchParams].every(([k, v]) => k === 'schema' && v === 'public')
    && origins.every(origin => locales.includes(new URL(origin).hostname))
    && ((input.NODE_ENV === 'development' && db.pathname === '/aytana_dev')
      || (input.NODE_ENV === 'test' && db.pathname === '/aytana_test'));
  return { ...parsed.data, origins, mailpit: local && smtp.success && origins.includes(smtp.data.ACTIVATION_BASE_URL) ? smtp.data : undefined };
}
export type Configuracion = ReturnType<typeof leerConfiguracion>;
