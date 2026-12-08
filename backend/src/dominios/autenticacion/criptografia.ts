import { randomBytes, createHash } from 'node:crypto';
import { hash, verify, argon2id } from 'argon2';
export const crearSecreto = () => randomBytes(32).toString('base64url');
export const hashSecreto = (secreto: string) => createHash('sha256').update(secreto).digest();
export const hashContrasena = (valor: string) => hash(valor, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
let hashFicticio: Promise<string> | undefined;
// Misma verificación costosa aunque el correo no exista; nunca es una credencial usable.
export async function verificarContrasena(valor: string, almacenado?: string) {
  hashFicticio ??= hashContrasena(crearSecreto());
  const fallback = await hashFicticio;
  try { return await verify(almacenado ?? fallback, valor) && Boolean(almacenado); }
  catch { await verify(fallback, valor); return false; }
}
