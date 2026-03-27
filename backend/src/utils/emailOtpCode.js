import crypto from 'crypto';

function key() {
  return process.env.EMAIL_OTP_PEPPER || process.env.JWT_SECRET || 'fallback-pepper';
}

export function generateSixDigitCode() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

export function hashEmailOtp(code) {
  return crypto.createHmac('sha256', key()).update(String(code).trim(), 'utf8').digest('hex');
}

export function timingSafeEqualHex(a, b) {
  try {
    const x = Buffer.from(String(a), 'hex');
    const y = Buffer.from(String(b), 'hex');
    if (x.length !== y.length) return false;
    return crypto.timingSafeEqual(x, y);
  } catch {
    return false;
  }
}
