import { useState } from 'react';
import { Link } from 'react-router-dom';
import FormCard from '../components/FormCard';
import { api, getErrorMessage } from '../services/api';

export default function RegisterPage() {
  const [mail, mailSet] = useState('');
  const [pwd, pwdSet] = useState('');
  const [busy, busySet] = useState(false);
  const [oops, oopsSet] = useState('');
  const [win, winSet] = useState(null);

  const send = async (ev) => {
    ev.preventDefault();
    oopsSet('');
    busySet(true);
    try {
      winSet((await api.post('/register', { email: mail, password: pwd })).data);
    } catch (e) {
      oopsSet(getErrorMessage(e));
    } finally {
      busySet(false);
    }
  };

  if (win) {
    return (
      <FormCard
        title="ok compte"
        subtitle="QR pour authenticator (ou équivalent TOTP)"
        footer={<Link to="/login">login →</Link>}
      >
        {win.qrDataUrl ? (
          <div className="qr-wrap">
            <img src={win.qrDataUrl} alt="qr" width={200} height={200} />
          </div>
        ) : null}
        <p className="alert alert-info">sinon recopiez le secret base32 quelque part.</p>
        <p className="mono">{win.otpSecret}</p>
      </FormCard>
    );
  }

  return (
    <FormCard
      title="register"
      subtitle="mail + mdp 8+ chars → secret otp généré"
      footer={
        <>
          déjà inscrit ? <Link to="/login">login</Link>
        </>
      }
    >
      {oops ? (
        <div className="alert alert-error" role="alert">
          {oops}
        </div>
      ) : null}
      <form onSubmit={send}>
        <div className="form-field">
          <label htmlFor="reg-email">mail</label>
          <input
            id="reg-email"
            type="email"
            autoComplete="email"
            value={mail}
            onChange={(ev) => mailSet(ev.target.value)}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="reg-pass">mdp (8 min)</label>
          <input
            id="reg-pass"
            type="password"
            autoComplete="new-password"
            value={pwd}
            onChange={(ev) => pwdSet(ev.target.value)}
            minLength={8}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? '…' : 'créer'}
        </button>
      </form>
    </FormCard>
  );
}
