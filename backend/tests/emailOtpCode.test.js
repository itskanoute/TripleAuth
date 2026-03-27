import { describe, expect, it } from 'vitest';
import { generateSixDigitCode, hashEmailOtp, timingSafeEqualHex } from '../src/utils/emailOtpCode.js';

describe('emailOtpCode', () => {
  it('hash stable pour un même code', () => {
    const h1 = hashEmailOtp('123456');
    const h2 = hashEmailOtp('123456');
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(64);
  });

  it('timingSafeEqualHex ok', () => {
    const h = hashEmailOtp('999999');
    expect(timingSafeEqualHex(h, h)).toBe(true);
    expect(timingSafeEqualHex(h, hashEmailOtp('000000'))).toBe(false);
  });

  it('six digits pad', () => {
    const c = generateSixDigitCode();
    expect(c).toMatch(/^\d{6}$/);
  });
});
