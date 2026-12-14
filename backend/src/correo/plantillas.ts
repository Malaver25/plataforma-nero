import type { MensajeInvitacion, MensajeRecuperacion } from '../dominios/invitaciones/entrega.js';

export function plantilla(mensaje: MensajeInvitacion | MensajeRecuperacion, base: string) {
  const invitacion = 'invitacionId' in mensaje;
  const titulo = invitacion ? 'Activa tu cuenta empresarial' : 'Recupera tu contraseña';
  const instrucciones = invitacion
    ? 'Confirma tu empresa y establece una contraseña para acceder a AYTANA.'
    : 'Introduce este código en el proceso de recuperación de AYTANA para establecer una nueva contraseña.';
  const recurso = invitacion ? 'enlace' : 'código';
  const vigencia = 'De un solo uso. Vence el ' + mensaje.expira.toLocaleString('es-PE', {
    timeZone: 'America/Lima', dateStyle: 'long', timeStyle: 'short',
  }) + ' (hora de Lima).';
  const aviso = 'No compartas este ' + recurso + '. Si no esperabas este mensaje, ignóralo.';
  const codigo = mensaje.secreto;
  if (!/^[A-Za-z0-9_-]{43}$/.test(codigo)) throw new Error('Código de correo inválido.');
  const enlace = new URL('/aceptar-invitacion', base);
  if (invitacion) enlace.hash = codigo;
  const accion = invitacion
    ? `<a href="${enlace.href}" style="display:inline-block;padding:12px 24px;background:#f7c745;color:#18354d;font-weight:bold;text-decoration:none;border-radius:8px">Activar mi cuenta</a>`
    : `<p style="background:#fff4cf;padding:16px;font-family:monospace;word-break:break-all">${codigo}</p>`;
  return {
    subject: 'AYTANA · ' + titulo,
    text: ['AYTANA', titulo, instrucciones, invitacion ? 'Activar mi cuenta: ' + enlace.href : codigo, vigencia, aviso].join('\n\n'),
    html: `<!doctype html><html lang="es"><body style="margin:0;background:#f0f4f8;font:16px/1.55 Arial,sans-serif;color:#18354d">
      <div style="max-width:560px;margin:24px auto;background:#fff">
        <div style="background:#18354d;color:white;border-bottom:5px solid #f7c745;padding:20px 24px;font-size:22px;font-weight:bold">AYTANA</div>
        <div style="padding:24px"><h1 style="margin:0;font-size:23px">${titulo}</h1><p>${instrucciones}</p>
          ${accion}
          <p>${vigencia}</p><p style="font-size:14px">${aviso}</p>
        </div>
      </div></body></html>`,
  };
}
