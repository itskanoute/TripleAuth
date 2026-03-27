import {
  Registry,
  Counter,
  Histogram,
  collectDefaultMetrics,
} from 'prom-client';

const reg = new Registry();
collectDefaultMetrics({ register: reg, prefix: 'tripleauth_node_' });

const httpDur = new Histogram({
  name: 'tripleauth_http_request_duration_seconds',
  help: 'Durée des requêtes HTTP vers l’API',
  labelNames: ['method', 'path_group', 'status'],
  buckets: [0.005, 0.015, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
  registers: [reg],
});

const regUser = new Counter({
  name: 'tripleauth_register_total',
  help: 'Tentatives d’inscription',
  labelNames: ['result'],
  registers: [reg],
});

const pwdStep = new Counter({
  name: 'tripleauth_factor_password_total',
  help: 'Étape mot de passe (facteur connaissance)',
  labelNames: ['result', 'detail'],
  registers: [reg],
});

const otpStep = new Counter({
  name: 'tripleauth_factor_otp_total',
  help: 'Étape OTP / e-mail (facteur possession)',
  labelNames: ['result', 'channel'],
  registers: [reg],
});

const waStep = new Counter({
  name: 'tripleauth_factor_webauthn_total',
  help: 'WebAuthn / FIDO2 (facteur inhérence)',
  labelNames: ['phase', 'result'],
  registers: [reg],
});

const lockouts = new Counter({
  name: 'tripleauth_security_lockout_total',
  help: 'Compte verrouillé après seuil d’échecs',
  registers: [reg],
});

const http5xx = new Counter({
  name: 'tripleauth_http_server_errors_total',
  help: 'Réponses HTTP 5xx',
  registers: [reg],
});

const otpResend = new Counter({
  name: 'tripleauth_otp_email_resend_total',
  help: 'Demandes de renvoi du code e-mail OTP',
  registers: [reg],
});

export function observeHttp(method, pathGroup, status, seconds) {
  httpDur.observe({ method, path_group: pathGroup, status: String(status) }, seconds);
}

export function incRegister(result) {
  regUser.inc({ result });
}

export function incPassword(result, detail = 'none') {
  pwdStep.inc({ result, detail });
}

export function incOtp(result, channel) {
  otpStep.inc({ result, channel });
}

export function incWebAuthn(phase, result) {
  waStep.inc({ phase, result });
}

export function incLockout() {
  lockouts.inc();
}

export function incServerError() {
  http5xx.inc();
}

export function incOtpResend() {
  otpResend.inc();
}

export async function renderMetrics(res) {
  res.setHeader('Content-Type', reg.contentType);
  res.end(await reg.metrics());
}

/** Regroupe les paths pour limiter la cardinalité des labels */
export function pathGroup(path) {
  if (path === '/metrics' || path === '/health') return path;
  if (path.startsWith('/webauthn')) return '/webauthn/*';
  return path;
}
