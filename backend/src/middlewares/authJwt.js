import { verifyToken, LOGIN_STEP, WEBAUTHN_STEP } from '../utils/jwt.js';
import { logWithReq } from '../logger/index.js';

export function extractJwt(req) {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) return null;
  try {
    return verifyToken(h.slice(7));
  } catch {
    return null;
  }
}

export function requireJwtStep(expectedStep) {
  return (req, res, next) => {
    const decoded = extractJwt(req);
    if (!decoded) {
      logWithReq('warn', 'JWT absent ou faux', req, { expectedStep, reason: 'invalid_token' });
      return res.status(401).json({ error: 'Authentification requise (token invalide ou expiré).' });
    }
    if (decoded.step !== expectedStep) {
      logWithReq('warn', 'Mauvaise étape dans le jeton', req, {
        expectedStep,
        tokenStep: decoded.step,
      });
      return res.status(403).json({ error: "Cette action n'est pas autorisée à cette étape." });
    }
    req.auth = decoded;
    req.userId = Number(decoded.sub);
    next();
  };
}

export function requireFullAuth(req, res, next) {
  const decoded = extractJwt(req);
  if (!decoded || decoded.step !== 'complete') {
    logWithReq('warn', 'Besoin d’une session finale (WebAuthn fait)', req, {
      hasToken: Boolean(decoded),
      step: decoded?.step,
    });
    return res.status(401).json({ error: 'Session complète requise.' });
  }
  req.auth = decoded;
  req.userId = Number(decoded.sub);
  const skipLog = req.method === 'GET' && req.path === '/logs';
  if (!skipLog) {
    logWithReq('info', 'Route privée OK', req, { userId: req.userId });
  }
  next();
}

export { LOGIN_STEP, WEBAUTHN_STEP };
