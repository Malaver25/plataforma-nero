import { existsSync } from 'node:fs';
import { aprovisionar, conexionInicial } from './aprovisionar.js';
import { crearEntrada } from './entrada-protegida.js';
import { ErrorInicial } from './validaciones.js';

async function iniciar() {
  if (process.argv.length !== 3 || !['--dev', '--test'].includes(process.argv[2])) throw new ErrorInicial('USO_INVALIDO', 'Usar npm run provisionar -- --dev o --test. No pasar contraseñas ni otros argumentos.');
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new ErrorInicial('TERMINAL_REQUERIDA', 'Ejecutar personalmente en una terminal interactiva, sin redirecciones.');
  if (existsSync('.env')) process.loadEnvFile('.env');
  const destino = process.argv[2] === '--test' ? 'aytana_test' : 'aytana_dev';
  const url = conexionInicial(process.env[destino === 'aytana_test' ? 'TEST_DATABASE_URL' : 'DATABASE_URL'] ?? '', destino);
  process.stdout.write(`Inicialización de un solo uso en ${destino}. Solo operador autorizado con aytana_migrator.\nNo crea permisos funcionales ni activa empresas. Utilizar únicamente datos ficticios.\n`);
  const entrada = crearEntrada();
  const preguntar = (etiqueta: string) => entrada.preguntar(etiqueta);
  let contrasena = '', confirmacion = '';
  try {
    if (await preguntar(`Escribe INICIALIZAR ${destino} para continuar: `) !== `INICIALIZAR ${destino}`) throw new ErrorInicial('CANCELADO', 'Inicialización cancelada.');
    const correoGlobal = await preguntar('Correo de la primera cuenta global: ');
    contrasena = await entrada.preguntar('Contraseña global (15–256 caracteres; entrada oculta): ', true);
    confirmacion = await entrada.preguntar('Repetir contraseña (entrada oculta): ', true);
    if (contrasena !== confirmacion) throw new ErrorInicial('NO_COINCIDE', 'Las contraseñas no coinciden.');
    const incluir = await preguntar('¿Preparar también la primera empresa y su administrador pendientes? (si/no): ');
    if (!['si', 'no'].includes(incluir)) throw new ErrorInicial('DATOS_INVALIDOS', 'Responder si o no.');
    const empresa = incluir === 'si' ? {
      razonSocial: await preguntar('Razón social ficticia: '),
      ruc: await preguntar('RUC ficticio (11 dígitos): '),
      moneda: await preguntar('Moneda base (código de tres letras, por ejemplo PEN): '),
      zonaHoraria: await preguntar('Zona horaria (por ejemplo America/Lima): '),
      nombreAdministrador: await preguntar('Nombre ficticio del administrador empresarial: '),
      correoAdministrador: await preguntar('Correo distinto del administrador empresarial: '),
    } : undefined;
    entrada.cerrar();
    const resultado = await aprovisionar(url, destino, { correoGlobal, contrasena, empresa });
    process.stdout.write(`Inicialización confirmada. Cuenta global: ${resultado.cuentaGlobalId}.\n`);
    if (resultado.empresaPendienteId) process.stdout.write(`Empresa pendiente: ${resultado.empresaPendienteId}. Administrador empresarial sin credencial ni acceso hasta aceptación futura.\n`);
    process.stdout.write('El comando queda cerrado para esta base. No hay opción de reabrir, forzar ni conceder otros roles.\n');
  } finally { entrada.cerrar(); contrasena = ''; confirmacion = ''; }
}
iniciar().catch((error: unknown) => {
  const mensaje = error instanceof ErrorInicial ? `${error.codigo}: ${error.message}` : 'Operación cancelada o fallida. No compartir errores internos ni secretos.';
  process.stderr.write(mensaje + '\n'); process.exitCode = 1;
});
