const p = 'ta_';

export const KEYS = {
  loginToken: p + 'login_token',
  webauthnToken: p + 'webauthn_token',
  accessToken: p + 'access_token',
  needsRegistration: p + 'needs_webauthn_registration',
};

export function setItem(key, val) {
  if (val == null || val === '') localStorage.removeItem(key);
  else localStorage.setItem(key, String(val));
}

export function getItem(key) {
  return localStorage.getItem(key);
}

export function clearAuth() {
  for (const key of Object.values(KEYS)) {
    localStorage.removeItem(key);
  }
}
