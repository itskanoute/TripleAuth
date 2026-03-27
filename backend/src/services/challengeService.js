import { query } from '../config/db.js';

const CHALLENGE_TTL_MS = 5 * 60 * 1000;

export async function saveChallenge(userId, challengeBase64, type) {
  const expires = new Date(Date.now() + CHALLENGE_TTL_MS);
  await query('DELETE FROM webauthn_challenges WHERE user_id = ? AND challenge_type = ?', [
    userId,
    type,
  ]);
  await query(
    'INSERT INTO webauthn_challenges (user_id, challenge, challenge_type, expires_at) VALUES (?, ?, ?, ?)',
    [userId, challengeBase64, type, expires]
  );
}

export async function consumeChallenge(userId, type) {
  const q = `SELECT challenge FROM webauthn_challenges
     WHERE user_id = ? AND challenge_type = ? AND expires_at > NOW()
     ORDER BY id DESC LIMIT 1`;
  const rows = await query(q, [userId, type]);
  const hit = rows[0];
  if (!hit) return null;
  await query('DELETE FROM webauthn_challenges WHERE user_id = ? AND challenge_type = ?', [
    userId,
    type,
  ]);
  return hit.challenge;
}
