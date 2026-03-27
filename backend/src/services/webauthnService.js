import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';

const rpName = process.env.WEBAUTHN_RP_NAME || 'TripleAuth';
const rpID = process.env.WEBAUTHN_RP_ID || 'localhost';
const origin = process.env.WEBAUTHN_ORIGIN || 'http://localhost:5173';

export function getRpConfig() {
  return { rpName, rpID, origin };
}

export async function buildRegistrationOptions(userId, email) {
  const enc = new TextEncoder().encode(String(userId));
  return generateRegistrationOptions({
    rpName,
    rpID,
    userID: enc,
    userName: email,
    userDisplayName: email,
    attestationType: 'none',
    authenticatorSelection: {
      residentKey: 'preferred',
      userVerification: 'preferred',
    },
  });
}

export async function verifyRegistration(credentialResponse, expectedChallenge) {
  return verifyRegistrationResponse({
    response: credentialResponse,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    requireUserVerification: false,
  });
}

export async function buildAuthenticationOptions(credentialIdBase64Url) {
  const allow = credentialIdBase64Url ? [{ id: credentialIdBase64Url, type: 'public-key' }] : [];
  return generateAuthenticationOptions({
    rpID,
    allowCredentials: allow,
    userVerification: 'preferred',
  });
}

export async function verifyAuthentication(credentialResponse, expectedChallenge, stored) {
  const pub = Buffer.from(stored.publicKey, 'base64');
  return verifyAuthenticationResponse({
    response: credentialResponse,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpID,
    credential: {
      id: stored.id,
      publicKey: pub,
      counter: stored.counter,
    },
    requireUserVerification: false,
  });
}
