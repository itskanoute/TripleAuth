import nodemailer from 'nodemailer';
import { logWithReq, logger } from '../logger/index.js';

function transport() {
  if (!process.env.SMTP_HOST) return null;
  const user = process.env.SMTP_USER;
  const hasAuth = user != null && user !== '';
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: hasAuth ? { user, pass: process.env.SMTP_PASS || '' } : undefined,
  });
}

// Connexion étape 2 — code jetable par mail
export async function sendLoginOtpEmail({ to, code, req }) {
  const from = process.env.SMTP_FROM || 'TripleAuth <noreply@localhost>';
  const subject = 'Code TripleAuth';
  const body =
    `Bonjour,\n\nCode : ${code}\n\n10 min max. Sinon l’appli OTP marche aussi.\n\n` +
    `Pas vous ? Ignorez.\n`;

  const t = transport();
  if (!t) {
    logger.log({
      level: 'warn',
      message: 'pas de SMTP — code mail visible ici (meta) uniquement',
      meta: { to, code, hint: 'SMTP_HOST + user/pass dans .env' },
    });
    return { sent: false, mode: 'skipped' };
  }

  try {
    await t.sendMail({ from, to, subject, text: body });
    if (req) logWithReq('info', 'mail otp parti', req, { to });
    return { sent: true, mode: 'sent' };
  } catch (e) {
    if (req) logWithReq('error', 'mail otp down', req, { to, err: e.message });
    return { sent: false, mode: 'failed' };
  }
}
