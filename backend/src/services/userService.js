import { query } from '../config/db.js';

export async function findUserByEmail(email) {
  const rows = await query('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
  return rows[0] ?? null;
}

export async function findUserById(id) {
  const rows = await query('SELECT * FROM users WHERE id = ? LIMIT 1', [id]);
  return rows[0] ?? null;
}

export async function createUser(data) {
  const sql = `INSERT INTO users (email, password_hash, otp_secret, webauthn_public_key, failed_attempts, locked_until)
     VALUES (?, ?, ?, NULL, 0, NULL)`;
  const res = await query(sql, [data.email, data.passwordHash, data.otpSecret]);
  return Number(res.insertId);
}

export async function updateWebAuthnCredential(userId, jsonCredential) {
  await query('UPDATE users SET webauthn_public_key = ? WHERE id = ?', [jsonCredential, userId]);
}

export async function updateWebAuthnCounter(userId, newCounter) {
  const user = await findUserById(userId);
  if (!user?.webauthn_public_key) return;
  const blob = JSON.parse(user.webauthn_public_key);
  blob.counter = newCounter;
  await updateWebAuthnCredential(userId, JSON.stringify(blob));
}

export async function incrementFailedAttempts(userId) {
  await query('UPDATE users SET failed_attempts = failed_attempts + 1 WHERE id = ?', [userId]);
}

export async function lockUserUntil(userId, until) {
  await query('UPDATE users SET locked_until = ? WHERE id = ?', [until, userId]);
}

export async function resetFailedAttempts(userId) {
  await query('UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE id = ?', [userId]);
}

export async function setEmailOtpChallenge(userId, hashHex, expiresAt) {
  await query('UPDATE users SET email_otp_hash = ?, email_otp_expires_at = ? WHERE id = ?', [
    hashHex,
    expiresAt,
    userId,
  ]);
}

export async function clearEmailOtpChallenge(userId) {
  await query('UPDATE users SET email_otp_hash = NULL, email_otp_expires_at = NULL WHERE id = ?', [
    userId,
  ]);
}
