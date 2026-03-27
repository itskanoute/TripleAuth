import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { startRegistration, startAuthentication } from '@simplewebauthn/browser';
import FormCard from '../components/FormCard';
import { api, getErrorMessage } from '../services/api';
import { KEYS, getItem, setItem, clearAuth } from '../services/authStorage';

export default function BiometricPage() {
  const go = useNavigate();
  const waJwt = getItem(KEYS.webauthnToken);
  const firstTime = getItem(KEYS.needsRegistration) === '1';

  const [msg, msgSet] = useState('');
  const [ko, koSet] = useState('');
  const [pending, pendingSet] = useState(false);

  async function fireWebAuthn() {
    if (!waJwt) return;
    koSet('');
    pendingSet(true);
    const hdr = { Authorization: `Bearer ${waJwt}` };

    try {
      if (firstTime) {
        msgSet('enregistrement clé / biométrie…');
        const start = await api.post('/webauthn/register', { action: 'begin' }, { headers: hdr });
        const att = await startRegistration({ optionsJSON: start.data.options });
        const end = await api.post(
          '/webauthn/register',
          { action: 'finish', credential: att },
          { headers: hdr }
        );
        setItem(KEYS.accessToken, end.data.accessToken);
        setItem(KEYS.needsRegistration, '0');
        localStorage.removeItem(KEYS.webauthnToken);
        go('/dashboard');
        return;
      }

      msgSet('webauthn…');
      const s = await api.post('/webauthn/authenticate', { action: 'begin' }, { headers: hdr });
      const assertion = await startAuthentication({ optionsJSON: s.data.options });
      const e = await api.post(
        '/webauthn/authenticate',
        { action: 'finish', credential: assertion },
        { headers: hdr }
      );
      setItem(KEYS.accessToken, e.data.accessToken);
      localStorage.removeItem(KEYS.webauthnToken);
      go('/dashboard');
    } catch (ex) {
      koSet(getErrorMessage(ex));
      msgSet('raté');
    } finally {
      pendingSet(false);
    }
  }

  if (!waJwt) {
    return (
      <FormCard title="Session expirée" subtitle="plus de jeton webauthn">
        <Link to="/login" onClick={() => clearAuth()}>
          recommencer
        </Link>
      </FormCard>
    );
  }

  return (
    <FormCard
      title="Étape 3"
      subtitle={
        firstTime
          ? '1ère fois : créez passkey / biométrie sur cet navigateur.'
          : 'WebAuthn : empreinte, face id, clé usb…'
      }
      footer={<Link to="/login">annuler</Link>}
    >
      {ko ? (
        <div className="alert alert-error" role="alert">
          {ko}
        </div>
      ) : msg ? (
        <p className="alert alert-info">{msg}</p>
      ) : (
        <p className="alert alert-info">bouton → prompt navigateur</p>
      )}
      <button type="button" className="btn btn-primary" disabled={pending} onClick={fireWebAuthn}>
        {pending ? '…' : firstTime ? 'Enregistrer' : 'Valider'}
      </button>
    </FormCard>
  );
}
