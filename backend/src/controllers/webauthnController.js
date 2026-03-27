import * as userService from '../services/userService.js';
import * as challengeService from '../services/challengeService.js';
import * as webauthnService from '../services/webauthnService.js';
import { signAccessToken } from '../utils/jwt.js';
import { logWithReq } from '../logger/index.js';
import { incWebAuthn } from '../services/metrics.js';

function credFromDb(json) {
  if (!json) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export async function registerCredential(req, res, next) {
  try {
    const u = await userService.findUserById(req.userId);
    if (!u) {
      logWithReq('error', 'WA register: user introuvable', req, { userId: req.userId });
      incWebAuthn('register_begin', 'fail_no_user');
      return res.status(404).json({ error: 'Utilisateur introuvable.' });
    }

    const action = req.body?.action;

    if (action === 'begin') {
      if (u.webauthn_public_key) {
        logWithReq('warn', 'WA register begin: déjà une clé', req, { userId: u.id, email: u.email });
        incWebAuthn('register_begin', 'reject_exists');
        return res.status(400).json({
          error: 'Une clé WebAuthn est déjà enregistrée. Utilisez la connexion biométrique.',
        });
      }
      const opts = await webauthnService.buildRegistrationOptions(u.id, u.email);
      await challengeService.saveChallenge(u.id, opts.challenge, 'registration');
      logWithReq('info', 'WA création: options prêtes', req, { userId: u.id });
      incWebAuthn('register_begin', 'success');
      return res.json({ options: opts });
    }

    if (action === 'finish') {
      const att = req.body?.credential;
      if (!att || typeof att !== 'object') {
        incWebAuthn('register_finish', 'fail_bad_body');
        return res.status(400).json({ error: 'Réponse credential WebAuthn manquante.' });
      }

      const chal = await challengeService.consumeChallenge(u.id, 'registration');
      if (!chal) {
        logWithReq('warn', 'WA register finish: plus de challenge', req, { userId: u.id });
        incWebAuthn('register_finish', 'fail_no_challenge');
        return res.status(400).json({ error: 'Session WebAuthn expirée. Recommencez.' });
      }

      const vr = await webauthnService.verifyRegistration(att, chal);
      if (!vr.verified || !vr.registrationInfo?.credential) {
        logWithReq('warn', 'WA register: vérif KO', req, {
          userId: u.id,
          email: u.email,
          suspiciousActivity: true,
        });
        incWebAuthn('register_finish', 'fail_verify');
        return res.status(400).json({ error: "Impossible de valider l'enregistrement WebAuthn." });
      }

      const c = vr.registrationInfo.credential;
      const payload = JSON.stringify({
        id: c.id,
        publicKey: Buffer.from(c.publicKey).toString('base64'),
        counter: c.counter ?? 0,
      });
      await userService.updateWebAuthnCredential(u.id, payload);

      logWithReq('info', 'WA clé enregistrée', req, { userId: u.id, email: u.email });
      incWebAuthn('register_finish', 'success');

      return res.json({
        message: 'Biométrie enregistrée. Bienvenue sur TripleAuth.',
        accessToken: signAccessToken(u.id, u.email),
        userId: u.id,
        email: u.email,
      });
    }

    incWebAuthn('register', 'fail_bad_action');
    return res.status(400).json({ error: "Utilisez action: 'begin' ou 'finish'." });
  } catch (err) {
    logWithReq('error', 'registerCredential boom', req, { detail: err.message });
    next(err);
  }
}

export async function authenticateCredential(req, res, next) {
  try {
    const u = await userService.findUserById(req.userId);
    if (!u) return res.status(404).json({ error: 'Utilisateur introuvable.' });

    const saved = credFromDb(u.webauthn_public_key);
    if (!saved?.id) {
      logWithReq('warn', 'WA auth: pas de credential', req, { userId: u.id });
      return res.status(400).json({
        error: "Aucune clé WebAuthn. Complétez d'abord l'enregistrement.",
      });
    }

    const action = req.body?.action;

    if (action === 'begin') {
      const opts = await webauthnService.buildAuthenticationOptions(saved.id);
      await challengeService.saveChallenge(u.id, opts.challenge, 'authentication');
      logWithReq('info', 'WA login: challenge posé', req, { userId: u.id });
      incWebAuthn('auth_begin', 'success');
      return res.json({ options: opts });
    }

    if (action === 'finish') {
      const att = req.body?.credential;
      if (!att || typeof att !== 'object') {
        incWebAuthn('auth_finish', 'fail_bad_body');
        return res.status(400).json({ error: 'Réponse credential WebAuthn manquante.' });
      }
      const chal = await challengeService.consumeChallenge(u.id, 'authentication');
      if (!chal) {
        logWithReq('warn', 'WA auth finish: challenge mort', req, { userId: u.id });
        incWebAuthn('auth_finish', 'fail_no_challenge');
        return res.status(400).json({ error: 'Session WebAuthn expirée. Recommencez.' });
      }

      const va = await webauthnService.verifyAuthentication(att, chal, saved);
      if (!va.verified) {
        logWithReq('warn', 'WA auth refusée', req, {
          userId: u.id,
          email: u.email,
          suspiciousActivity: true,
        });
        incWebAuthn('auth_finish', 'fail_verify');
        return res.status(401).json({ error: 'Échec de la vérification WebAuthn.' });
      }

      await userService.updateWebAuthnCounter(u.id, va.authenticationInfo.newCounter);
      logWithReq('info', 'WA auth OK', req, { userId: u.id, email: u.email });
      incWebAuthn('auth_finish', 'success');

      return res.json({
        message: 'Connexion réussie.',
        accessToken: signAccessToken(u.id, u.email),
        userId: u.id,
        email: u.email,
      });
    }

    incWebAuthn('auth', 'fail_bad_action');
    return res.status(400).json({ error: "Utilisez action: 'begin' ou 'finish'." });
  } catch (err) {
    logWithReq('error', 'authenticateCredential boom', req, { detail: err.message });
    next(err);
  }
}
