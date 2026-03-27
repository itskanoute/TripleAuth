import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import FormCard from '../components/FormCard';
import { api, getErrorMessage } from '../services/api';
import { KEYS, getItem, setItem } from '../services/authStorage';

export default function OtpPage() {
  const nav = useNavigate();
  const { state } = useLocation();
  const hint = state?.loginHint ?? '';

  const jwt1 = getItem(KEYS.loginToken);
  const [digits, digitsSet] = useState('');
  const [spin, spinSet] = useState(false);
  const [fail, failSet] = useState('');
  const [infoMail, infoMailSet] = useState('');
  const [sending, sendingSet] = useState(false);

  if (!jwt1) {
    return (
      <FormCard title="expiré" subtitle="retour login">
        <Link to="/login">← login</Link>
      </FormCard>
    );
  }

  const postOtp = async (ev) => {
    ev.preventDefault();
    failSet('');
    spinSet(true);
    try {
      const r = await api.post(
        '/verify-otp',
        { otp: digits.replace(/\s/g, '') },
        { headers: { Authorization: `Bearer ${jwt1}` } }
      );
      setItem(KEYS.webauthnToken, r.data.webauthnToken);
      setItem(KEYS.needsRegistration, r.data.needsWebAuthnRegistration ? '1' : '0');
      localStorage.removeItem(KEYS.loginToken);
      nav('/biometric');
    } catch (e) {
      failSet(getErrorMessage(e));
    } finally {
      spinSet(false);
    }
  };

  const resend = async () => {
    infoMailSet('');
    failSet('');
    sendingSet(true);
    try {
      const r = await api.post('/resend-email-otp', {}, { headers: { Authorization: `Bearer ${jwt1}` } });
      infoMailSet(r.data.message ?? 'ok');
    } catch (e) {
      failSet(getErrorMessage(e));
    } finally {
      sendingSet(false);
    }
  };

  return (
    <FormCard
      title="Étape 2 — code"
      subtitle="6 chiffres : mail OU google authenticator / co."
      footer={<Link to="/login">stop</Link>}
    >
      {hint ? (
        <div className="alert alert-info" role="status">
          {hint}
        </div>
      ) : null}
      {infoMail ? (
        <div className="alert alert-info" role="status">
          {infoMail}
        </div>
      ) : null}
      {fail ? (
        <div className="alert alert-error" role="alert">
          {fail}
        </div>
      ) : null}

      <form onSubmit={postOtp}>
        <div className="form-field">
          <label htmlFor="otp">code</label>
          <input
            id="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            placeholder="______"
            value={digits}
            onChange={(ev) => digitsSet(ev.target.value.replace(/\D/g, '').slice(0, 6))}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={spin || digits.length < 6}>
          {spin ? '…' : 'ok'}
        </button>
      </form>

      <p className="otp-resend">
        <button type="button" className="link-button" disabled={sending} onClick={resend}>
          {sending ? '…' : 'renvoyer mail'}
        </button>
      </p>
    </FormCard>
  );
}
