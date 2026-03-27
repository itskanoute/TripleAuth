import { describe, expect, it } from 'vitest';
import { signLoginOtpToken, verifyToken, LOGIN_STEP } from '../src/utils/jwt.js';

describe('jwt', () => {
  it('signe et vérifie une étape login_otp', () => {
    const t = signLoginOtpToken(42);
    const p = verifyToken(t);
    expect(Number(p.sub)).toBe(42);
    expect(p.step).toBe(LOGIN_STEP);
  });
});
