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
export function leerConfiguracion(input: NodeJS.ProcessEnv = process.env) {
  const parsed = entorno.safeParse(input);
  if (!parsed.success) throw new Error('Configuración backend inválida; revisar variables locales sin imprimir secretos.');
  const origins = parsed.data.CORS_ORIGINS.split(',').map(value => value.trim());
  if (!origins.length || origins.some(value => {
    try { const url = new URL(value); return url.origin !== value || !['http:', 'https:'].includes(url.protocol) || (parsed.data.NODE_ENV === 'production' && url.protocol !== 'https:'); }
    catch { return true; }
  })) throw new Error('CORS_ORIGINS debe contener orígenes explícitos válidos.');
  return { ...parsed.data, origins };
}
export type Configuracion = ReturnType<typeof leerConfiguracion>;
