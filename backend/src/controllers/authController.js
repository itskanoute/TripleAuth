import bcrypt from 'bcrypt';
import QRCode from 'qrcode';
import * as userService from '../services/userService.js';
import * as otpService from '../services/otpService.js';
import { sendLoginOtpEmail } from '../services/emailService.js';
import { signLoginOtpToken, signWebAuthnPendingToken } from '../utils/jwt.js';
import { generateSixDigitCode, hashEmailOtp, timingSafeEqualHex } from '../utils/emailOtpCode.js';
import { logWithReq } from '../logger/index.js';
import {
  incLockout,
  incOtp,
  incPassword,
  incRegister,
  incOtpResend,
} from '../services/metrics.js';

const SALT_ROUNDS = 12;
const MAX_PASSWORD_FAILURES = 5;
const LOCK_MINUTES = 30;
const EMAIL_OTP_TTL_MS = 10 * 60 * 1000;

async function pushEmailCode(user, req) {
  const code = generateSixDigitCode();
  const digest = hashEmailOtp(code);
  const deadline = new Date(Date.now() + EMAIL_OTP_TTL_MS);
  await userService.setEmailOtpChallenge(user.id, digest, deadline);
  return sendLoginOtpEmail({ to: user.email, code, req });
}

function looksLikeEmail(s) {
  return typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
}

const AFTER_LOGIN_MSG = {
  sent: (email) =>
    `Mot de passe accepté. Code envoyé sur ${email} — ou saisissez celui de votre appli OTP.`,
  failed:
    'Mot de passe OK mais l’e-mail est parti en erreur : utilisez l’appli OTP ou « renvoyer le code ».',
  skipped:
    'Mot de passe OK. Pas de SMTP : le code mail est seulement dans les logs serveur ; utilisez l’appli OTP ou configurez SMTP.',
  default:
    'Mot de passe accepté. Entrez le code à 6 chiffres (mail ou appli OTP).',
};

function pickLoginMessage(mode, email) {
  if (mode === 'sent') return AFTER_LOGIN_MSG.sent(email);
  if (mode === 'failed') return AFTER_LOGIN_MSG.failed;
  if (mode === 'skipped') return AFTER_LOGIN_MSG.skipped;
  return AFTER_LOGIN_MSG.default;
}

function accountLockedUntil(row) {
  if (!row.locked_until) return false;
  return new Date(row.locked_until) > new Date();
}

export async function register(req, res, next) {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = req.body?.password;

    if (!looksLikeEmail(email) || typeof password !== 'string' || password.length < 8) {
      logWithReq('warn', 'register: données pourries', req, { email });
      return res.status(400).json({
        error: 'Email valide et mot de passe (min. 8 caractères) requis.',
      });
    }

    if (await userService.findUserByEmail(email)) {
      logWithReq('warn', 'register: doublon email', req, { email });
      incRegister('duplicate');
      return res.status(409).json({ error: 'Cet email est déjà enregistré.' });
    }

    const hash = await bcrypt.hash(password, SALT_ROUNDS);
    const secret = otpService.generateOtpSecret();
    const userId = await userService.createUser({
      email,
      passwordHash: hash,
      otpSecret: secret.base32,
    });

    let qrDataUrl = null;
    try {
      qrDataUrl = await QRCode.toDataURL(secret.otpauth_url);
    } catch (e) {
      logWithReq('error', 'QR inscription', req, { detail: e.message });
    }

    logWithReq('info', `nouveau compte ${email}`, req, { userId });
    incRegister('success');

    return res.status(201).json({
      message: 'Compte créé. Scannez le QR avec Google Authenticator (ou équivalent).',
      userId,
      email,
      otpAuthUrl: secret.otpauth_url,
      otpSecret: secret.base32,
      qrDataUrl,
    });
  } catch (err) {
    logWithReq('error', 'register crash', req, { detail: err.message });
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = req.body?.password;

    if (!looksLikeEmail(email) || typeof password !== 'string') {
      logWithReq('warn', 'login: champs vides ou invalides', req, { email });
      incPassword('fail', 'invalid_input');
      return res.status(400).json({ error: 'Email et mot de passe requis.' });
    }

    const row = await userService.findUserByEmail(email);
    if (!row) {
      logWithReq('warn', 'login: user inconnu', req, { email, suspiciousActivity: true });
      return res.status(401).json({ error: 'Identifiants incorrects.' });
    }

    if (accountLockedUntil(row)) {
      logWithReq('warn', 'login: compte lock', req, {
        email,
        userId: row.id,
        suspiciousActivity: true,
      });
      incPassword('fail', 'locked');
      return res.status(423).json({
        error: 'Compte verrouillé après trop de tentatives. Réessayez plus tard.',
      });
    }

    const okPwd = await bcrypt.compare(password, row.password_hash);
    if (!okPwd) {
      await userService.incrementFailedAttempts(row.id);
      const again = await userService.findUserById(row.id);
      const n = Number(again.failed_attempts);

      if (n >= MAX_PASSWORD_FAILURES) {
        const lockEnd = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
        await userService.lockUserUntil(row.id, lockEnd);
        logWithReq('warn', 'trop de mauvais mdp → lock', req, {
          email,
          userId: row.id,
          attempts: n,
          lockedUntil: lockEnd.toISOString(),
          suspiciousActivity: true,
        });
        incLockout();
        incPassword('fail', 'lockout_triggered');
        return res.status(423).json({
          error: `Compte verrouillé ${LOCK_MINUTES} minutes après ${MAX_PASSWORD_FAILURES} échecs.`,
        });
      }

      logWithReq('warn', 'mauvais mot de passe', req, {
        email,
        userId: row.id,
        failedAttempts: n,
        suspiciousActivity: true,
      });
      return res.status(401).json({ error: 'Identifiants incorrects.' });
    }

    await userService.resetFailedAttempts(row.id);
    const loginToken = signLoginOtpToken(row.id);
    const mail = await pushEmailCode(row, req);

    logWithReq('info', 'mdp ok → otp', req, {
      email,
      userId: row.id,
      emailOtpDelivery: mail.mode,
    });
    incPassword('success', 'ok');

    return res.json({
      message: pickLoginMessage(mail.mode, row.email),
      loginToken,
      userId: row.id,
      email: row.email,
      emailOtpDelivery: mail.mode,
    });
  } catch (err) {
    logWithReq('error', 'login crash', req, { detail: err.message });
    next(err);
  }
}

export async function verifyOtp(req, res, next) {
  try {
    const raw = req.body?.otp || req.body?.token;
    const user = await userService.findUserById(req.userId);

    if (!user) {
      logWithReq('error', 'verifyOtp: id fantôme', req, { userId: req.userId });
      incOtp('fail', 'no_user');
      return res.status(404).json({ error: 'Utilisateur introuvable.' });
    }

    if (typeof raw !== 'string' || raw.length < 6) {
      logWithReq('warn', 'verifyOtp: code trop court', req, { userId: user.id });
      incOtp('fail', 'bad_format');
      return res.status(400).json({ error: 'Code OTP à 6 chiffres requis.' });
    }

    const totpFine = otpService.verifyTotp(user.otp_secret, raw);

    let mailFine = false;
    if (user.email_otp_hash && user.email_otp_expires_at) {
      if (new Date(user.email_otp_expires_at) > new Date()) {
        mailFine = timingSafeEqualHex(hashEmailOtp(raw), user.email_otp_hash);
      }
    }

    if (!totpFine && !mailFine) {
      logWithReq('warn', 'code refusé (totp+mail)', req, {
        userId: user.id,
        email: user.email,
        suspiciousActivity: true,
      });
      incOtp('fail', 'bad_code');
      return res.status(401).json({
        error: 'Code incorrect ou expiré (e-mail ou application OTP).',
      });
    }

    await userService.clearEmailOtpChallenge(user.id);
    incOtp('success', totpFine ? 'totp' : 'email');

    if (mailFine && !totpFine) {
      logWithReq('info', 'otp depuis mail', req, { userId: user.id, email: user.email });
    }

    const webauthnToken = signWebAuthnPendingToken(user.id);
    const firstWa = !user.webauthn_public_key;

    logWithReq('info', 'otp ok → webauthn', req, {
      userId: user.id,
      email: user.email,
      needsWebAuthnRegistration: firstWa,
    });

    return res.json({
      message: firstWa
        ? 'OTP valide. Enregistrez votre biométrie / clé de sécurité.'
        : 'OTP valide. Authentifiez-vous avec WebAuthn.',
      webauthnToken,
      needsWebAuthnRegistration: firstWa,
      userId: user.id,
      email: user.email,
    });
  } catch (err) {
    logWithReq('error', 'verifyOtp crash', req, { detail: err.message });
    next(err);
  }
}

const RESEND_TEXT = {
  sent: 'Un nouveau code a été envoyé par e-mail.',
  skipped: 'Pas de SMTP : regardez les logs ou utilisez l’appli OTP.',
  failed: "L'envoi a foiré — réessayez ou prenez l'appli OTP.",
};

export async function resendEmailOtp(req, res, next) {
  try {
    const u = await userService.findUserById(req.userId);
    if (!u) return res.status(404).json({ error: 'Utilisateur introuvable.' });

    const out = await pushEmailCode(u, req);
    logWithReq('info', 'resend mail otp', req, {
      userId: u.id,
      email: u.email,
      emailOtpDelivery: out.mode,
    });
    incOtpResend();

    return res.json({
      message: RESEND_TEXT[out.mode] || RESEND_TEXT.sent,
      emailOtpDelivery: out.mode,
    });
  } catch (err) {
    logWithReq('error', 'resendEmailOtp crash', req, { detail: err.message });
    next(err);
  }
}
