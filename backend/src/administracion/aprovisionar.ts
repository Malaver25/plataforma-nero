import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { hashContrasena } from '../dominios/autenticacion/criptografia.js';
import { ErrorInicial, inicialSchema } from './validaciones.js';

export function conexionInicial(url: string, destino: 'aytana_dev' | 'aytana_test') {
  try {
    const value = new URL(url);
    if (!['postgres:', 'postgresql:'].includes(value.protocol) || value.username !== 'aytana_migrator' ||
      !['127.0.0.1', 'localhost', '[::1]'].includes(value.hostname) || value.pathname !== `/${destino}` || value.hash ||
      [...value.searchParams].some(([key, val]) => key !== 'schema' || val !== 'public')) throw new Error();
    return value.toString();
  } catch { throw new ErrorInicial('CONEXION_INVALIDA', 'Se requiere aytana_migrator y la base local elegida.'); }
}

// Exclusivamente CLI offline. No importar desde app.ts ni desde el runtime HTTP.
export async function aprovisionar(url: string, destino: 'aytana_dev' | 'aytana_test', entrada: unknown) {
  const parsed = inicialSchema.safeParse(entrada);
  if (!parsed.success) throw new ErrorInicial('DATOS_INVALIDOS', 'Datos inválidos; revisar formato de correo, contraseña, RUC y campos de empresa.');
  const datos = parsed.data;
  const client = new pg.Client({ connectionString: conexionInicial(url, destino), options: '-c timezone=UTC', connectionTimeoutMillis: 5000 });
  const globalId = randomUUID(), rolGlobal = randomUUID();
  const empresaId = datos.empresa ? randomUUID() : null;
  try {
    await client.connect();
    const { rows: [rol] } = await client.query('SELECT current_user AS nombre,rolsuper,rolcreatedb,rolcreaterole,rolbypassrls FROM pg_roles WHERE rolname=current_user');
    if (rol.nombre !== 'aytana_migrator' || rol.rolsuper || rol.rolcreatedb || rol.rolcreaterole || rol.rolbypassrls) throw new ErrorInicial('ROL_INVALIDO', 'Rol administrativo no autorizado para este comando.');
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout='10s'");
    await client.query("SET LOCAL statement_timeout='15s'");
    // Todas las instancias de este CLI compiten por el mismo bloqueo, incluso con correos diferentes.
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('aytana.bootstrap.inicial',0))");
    const { rowCount } = await client.query("SELECT id FROM evento_auditoria WHERE accion='bootstrap.inicial' AND empresa_id IS NULL");
    const existente = await client.query("SELECT 1 FROM cuenta_rol_global cr JOIN cuenta c ON c.id=cr.cuenta_id JOIN rol_global r ON r.id=cr.rol_global_id WHERE c.estado='activa' AND r.activo LIMIT 1");
    const reservado = await client.query("SELECT 1 FROM rol_global WHERE codigo='administrador_global_inicial'");
    if (rowCount || existente.rowCount || reservado.rowCount) throw new ErrorInicial('INICIALIZACION_CERRADA', 'La inicialización ya está cerrada o existe administración global; no se concedieron privilegios.');
    const hash = await hashContrasena(datos.contrasena);
    await client.query("INSERT INTO cuenta(id,correo,correo_canonico,estado) VALUES ($1,$2,$2,'activa')", [globalId, datos.correoGlobal]);
    await client.query('INSERT INTO credencial(cuenta_id,hash_argon2id) VALUES ($1,$2)', [globalId, hash]);
    await client.query("INSERT INTO rol_global(id,codigo,nombre) VALUES ($1,'administrador_global_inicial','Administrador global inicial')", [rolGlobal]);
    await client.query('INSERT INTO cuenta_rol_global(cuenta_id,rol_global_id) VALUES ($1,$2)', [globalId, rolGlobal]);
    // Unico permiso global explicitamente autorizado; no permisos empresariales.
    await client.query("INSERT INTO rol_global_permiso(rol_global_id,permiso_id) SELECT $1,id FROM permiso WHERE codigo='empresas.invitacion_inicial' AND ambito='global'", [rolGlobal]);
    if (datos.empresa && empresaId) {
      const empresa = datos.empresa;
      const cuentaId = randomUUID(), personaId = randomUUID(), rolId = randomUUID(), membresiaId = randomUUID();
      await client.query("SELECT set_config('app.empresa_id',$1,true)", [empresaId]);
      await client.query("INSERT INTO empresa(id,razon_social,ruc,estado,moneda,zona_horaria) VALUES ($1,$2,$3,'pendiente',$4,$5)", [empresaId, empresa.razonSocial, empresa.ruc, empresa.moneda, empresa.zonaHoraria]);
      await client.query("INSERT INTO cuenta(id,correo,correo_canonico,estado) VALUES ($1,$2,$2,'pendiente')", [cuentaId, empresa.correoAdministrador]);
      await client.query("INSERT INTO persona(id,empresa_id,nombre,estado) VALUES ($1,$2,$3,'inactiva')", [personaId, empresaId, empresa.nombreAdministrador]);
      await client.query("INSERT INTO rol_empresarial(id,empresa_id,codigo,nombre) VALUES ($1,$2,'administrador_empresarial_inicial','Administrador empresarial inicial')", [rolId, empresaId]);
      await client.query("INSERT INTO membresia(id,empresa_id,cuenta_id,persona_id,rol_empresarial_id,estado,administrador_inicial) VALUES ($1,$2,$3,$4,$5,'pendiente',true)", [membresiaId, empresaId, cuentaId, personaId, rolId]);
      await client.query("INSERT INTO evento_auditoria(id,empresa_id,actor_cuenta_id,accion,resultado,correlacion_id,detalle) VALUES ($1,$2,$3,'bootstrap.empresa_pendiente','exito',$4,$5::jsonb)", [randomUUID(), empresaId, globalId, randomUUID(), JSON.stringify({ cuentaId, personaId, membresiaId, rolId })]);
    }
    await client.query("INSERT INTO evento_auditoria(id,actor_cuenta_id,accion,resultado,correlacion_id,detalle) VALUES ($1,$2,'bootstrap.inicial','exito',$3,$4::jsonb)", [randomUUID(), globalId, randomUUID(), JSON.stringify({ version: 1, empresaPendienteId: empresaId })]);
    await client.query('COMMIT');
    return { cuentaGlobalId: globalId, empresaPendienteId: empresaId };
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    if (error instanceof ErrorInicial) throw error;
    const codigo = error instanceof Error && 'code' in error ? String(error.code) : '';
    if (codigo === '23505') throw new ErrorInicial('DUPLICADO', 'Ya existe un registro con esos identificadores. No se guardó el aprovisionamiento.');
    throw new ErrorInicial('APROVISIONAMIENTO_FALLIDO', 'No se completó el aprovisionamiento. Revisar conexión, migraciones y permisos sin compartir secretos.');
  } finally { await client.end(); }
}
