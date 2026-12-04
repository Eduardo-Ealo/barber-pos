const env = require('../config/env');

const escapeHtml = (value) =>
  value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);

const sendPasswordResetEmail = async (email, resetUrl) => {
  if (!env.brevo.apiKey || !env.brevo.senderEmail) {
    throw new Error('BREVO_API_KEY y BREVO_SENDER_EMAIL no están configuradas');
  }

  const safeResetUrl = escapeHtml(resetUrl);
  const safeLogoUrl = escapeHtml(`${env.publicAppUrl}/barberia-icon.png`);
  const textContent = [
    'BARBER POS',
    '',
    'Restablece tu contraseña',
    'Recibimos una solicitud para cambiar la contraseña de tu cuenta.',
    `Abre este enlace para crear una nueva contraseña: ${resetUrl}`,
    '',
    'El enlace vence en 30 minutos y solo se puede usar una vez.',
    'Si no solicitaste este cambio, ignora este correo. Tu contraseña no cambiará.',
    '',
    'Barber POS | Gestión para barberías',
  ].join('\n');
  const htmlContent = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <title>Restablece tu contraseña | Barber POS</title>
  </head>
  <body style="margin:0;padding:0;background-color:#f1f5f5;font-family:Arial,Helvetica,sans-serif;color:#243b3a;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
      Usa el enlace seguro para crear una nueva contraseña de Barber POS.
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f1f5f5;">
      <tr>
        <td align="center" style="padding:36px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
            <tr>
              <td align="center" style="padding:0 0 20px;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td align="center" style="width:76px;height:76px;border-radius:20px;background-color:#ffffff;">
                      <img src="${safeLogoUrl}" width="64" height="64" alt="Barber POS" style="display:block;width:64px;height:64px;border:0;object-fit:contain;">
                    </td>
                  </tr>
                </table>
                <p style="margin:12px 0 0;font-size:20px;line-height:26px;font-weight:700;letter-spacing:1px;color:#123b38;">BARBER POS</p>
                <p style="margin:3px 0 0;font-size:11px;line-height:16px;letter-spacing:2px;color:#6b8280;">GESTIÓN PARA BARBERÍAS</p>
              </td>
            </tr>
            <tr>
              <td style="padding:0;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#ffffff;border:1px solid #e1e9e8;border-radius:16px;">
                  <tr>
                    <td style="padding:36px 40px 32px;">
                      <p style="margin:0 0 12px;font-size:11px;line-height:16px;font-weight:700;letter-spacing:1.5px;color:#0f766e;">RECUPERACIÓN DE CUENTA</p>
                      <h1 style="margin:0 0 16px;font-size:26px;line-height:34px;font-weight:700;color:#173b38;">Crea una nueva contraseña</h1>
                      <p style="margin:0 0 12px;font-size:15px;line-height:24px;color:#435856;">Recibimos una solicitud para cambiar la contraseña de tu cuenta.</p>
                      <p style="margin:0 0 26px;font-size:15px;line-height:24px;color:#435856;">Presiona el botón para elegir una contraseña nueva y volver a entrar a Barber POS.</p>
                      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;">
                        <tr>
                          <td align="center" style="border-radius:8px;background-color:#0f766e;">
                            <a href="${safeResetUrl}" target="_blank" style="display:inline-block;padding:15px 26px;border:1px solid #0f766e;border-radius:8px;color:#ffffff;font-size:15px;line-height:20px;font-weight:700;text-decoration:none;">Restablecer mi contraseña</a>
                          </td>
                        </tr>
                      </table>
                      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;background-color:#f3f8f7;border-radius:8px;">
                        <tr>
                          <td style="padding:14px 16px;">
                            <p style="margin:0;font-size:13px;line-height:20px;color:#435856;"><strong style="color:#173b38;">Por seguridad:</strong> el enlace vence en 30 minutos y solo puede usarse una vez.</p>
                          </td>
                        </tr>
                      </table>
                      <p style="margin:0 0 8px;font-size:12px;line-height:18px;color:#667b79;">¿El botón no funciona? Copia y pega este enlace en tu navegador:</p>
                      <p style="margin:0;word-break:break-all;font-size:12px;line-height:19px;"><a href="${safeResetUrl}" target="_blank" style="color:#0f766e;text-decoration:underline;">${safeResetUrl}</a></p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:18px 40px 22px;border-top:1px solid #edf1f0;">
                      <p style="margin:0;font-size:12px;line-height:19px;color:#71817f;">Si no solicitaste este cambio, puedes ignorar este mensaje. Tu contraseña seguirá siendo la misma.</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:20px 12px 0;">
                <p style="margin:0;font-size:11px;line-height:18px;color:#82918f;">Correo automático de seguridad · Barber POS</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': env.brevo.apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: 'Barber POS', email: env.brevo.senderEmail },
      to: [{ email }],
      subject: 'Restablece tu contraseña | Barber POS',
      textContent,
      htmlContent,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (response.ok) {
    await response.body?.cancel();
    return;
  }

  const responseBody = await response.text();
  let providerError;
  try {
    providerError = JSON.parse(responseBody);
  } catch {
    providerError = null;
  }
  const detail = [providerError?.code, providerError?.message]
    .filter((value) => typeof value === 'string')
    .join(': ')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[correo oculto]')
    .replace(/xkeysib-[^\s"'<>]+/gi, '[clave oculta]')
    .replace(/[\r\n\0]/g, ' ')
    .slice(0, 200);
  throw new Error(
    `Brevo rechazó el envío (HTTP ${response.status})${detail ? `: ${detail}` : ''}`
  );
};

const sendSystemAlertEmail = async (email, alert) => {
  if (!env.brevo.apiKey || !env.brevo.senderEmail) {
    throw new Error('BREVO_API_KEY y BREVO_SENDER_EMAIL no están configuradas');
  }

  const safeTitle = escapeHtml(String(alert.title));
  const safeMessage = escapeHtml(String(alert.message));
  const textContent = [
    'BARBER POS · ALERTA DEL SISTEMA',
    '',
    alert.title,
    alert.message,
    '',
    'Consulta el panel de Estado del sistema para ver el estado y el historial de esta alerta.',
  ].join('\n');
  const htmlContent = `<!doctype html>
<html lang="es">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${safeTitle} | Barber POS</title></head>
  <body style="margin:0;padding:24px;background:#f1f5f5;font-family:Arial,Helvetica,sans-serif;color:#243b3a;">
    <main style="max-width:560px;margin:0 auto;padding:28px;background:#fff;border:1px solid #e1e9e8;border-radius:16px;">
      <p style="margin:0 0 8px;color:#0f766e;font-size:12px;font-weight:700;letter-spacing:1px;">BARBER POS · ALERTA DEL SISTEMA</p>
      <h1 style="margin:0 0 16px;font-size:22px;color:#173b38;">${safeTitle}</h1>
      <p style="margin:0;color:#435856;line-height:1.6;">${safeMessage}</p>
      <p style="margin:24px 0 0;color:#71817f;font-size:12px;">Revisa el panel de Estado del sistema para consultar los detalles y el historial.</p>
    </main>
  </body>
</html>`;
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'api-key': env.brevo.apiKey,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sender: { name: 'Barber POS', email: env.brevo.senderEmail },
      to: [{ email }],
      subject: `[Barber POS] ${alert.title}`,
      textContent,
      htmlContent,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (response.ok) {
    await response.body?.cancel();
    return;
  }
  const responseBody = await response.text();
  let providerError;
  try {
    providerError = JSON.parse(responseBody);
  } catch {
    providerError = null;
  }
  const detail = [providerError?.code, providerError?.message]
    .filter((value) => typeof value === 'string')
    .join(': ')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[correo oculto]')
    .replace(/xkeysib-[^\s"'<>]+/gi, '[clave oculta]')
    .replace(/[\r\n\0]/g, ' ')
    .slice(0, 200);
  throw new Error(`Brevo rechazó la alerta (HTTP ${response.status})${detail ? `: ${detail}` : ''}`);
};

module.exports = { sendPasswordResetEmail, sendSystemAlertEmail };
