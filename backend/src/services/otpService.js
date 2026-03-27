import speakeasy from 'speakeasy';

export function generateOtpSecret() {
  return speakeasy.generateSecret({ name: 'TripleAuth', length: 32 });
}

export function verifyTotp(secretBase32, token) {
  return speakeasy.totp.verify({
    secret: secretBase32,
    encoding: 'base32',
    token: String(token).replace(/\s/g, ''),
    window: 1,
  });
}
