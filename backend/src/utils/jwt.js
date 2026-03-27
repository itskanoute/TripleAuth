import 'dotenv/config';
import jwt from 'jsonwebtoken';

const SECRET = process.env.JWT_SECRET;
if (!SECRET && process.env.NODE_ENV !== 'test') {
  console.warn('[jwt] JWT_SECRET manquant dans .env');
}

const LOGIN_STEP = 'login_otp';
const WEBAUTHN_STEP = 'login_webauthn';

function sign(payload, expiresIn = '15m') {
  return jwt.sign(payload, SECRET || 'dev-insecure-secret', { expiresIn });
}

export function signLoginOtpToken(userId) {
  return sign({ sub: userId, step: LOGIN_STEP }, '15m');
}

export function signWebAuthnPendingToken(userId) {
  return sign({ sub: userId, step: WEBAUTHN_STEP }, '15m');
}

export function signAccessToken(userId, email) {
  return sign({ sub: userId, email, step: 'complete' }, '24h');
}

export function verifyToken(token) {
  return jwt.verify(token, SECRET || 'dev-insecure-secret');
}

export { LOGIN_STEP, WEBAUTHN_STEP };
