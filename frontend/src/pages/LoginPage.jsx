import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import FormCard from '../components/FormCard';
import { api, getErrorMessage } from '../services/api';
import { KEYS, setItem, clearAuth } from '../services/authStorage';

export default function LoginPage() {
  const router = useNavigate();
  const [login, loginSet] = useState('');
  const [pass, passSet] = useState('');
  const [wait, waitSet] = useState(false);
  const [bad, badSet] = useState('');

  const submit = async (ev) => {
    ev.preventDefault();
    badSet('');
    waitSet(true);
    clearAuth();
    try {
      const rep = await api.post('/login', { email: login, password: pass });
      setItem(KEYS.loginToken, rep.data.loginToken);
      router('/otp', { state: { loginHint: rep.data.message ?? '' } });
    } catch (e) {
      badSet(getErrorMessage(e));
    } finally {
      waitSet(false);
    }
  };

  return (
    <FormCard
      title="Étape 1 — login"
      subtitle="puis code mail ou appli OTP, puis webauthn."
      footer={
        <>
          pas de compte ? <Link to="/register">register</Link>
        </>
      }
    >
      {bad ? (
        <div className="alert alert-error" role="alert">
          {bad}
        </div>
      ) : null}
      <form onSubmit={submit}>
        <div className="form-field">
          <label htmlFor="login-email">mail</label>
          <input
            id="login-email"
            type="email"
            autoComplete="username"
            value={login}
            onChange={(ev) => loginSet(ev.target.value)}
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="login-pass">mdp</label>
          <input
            id="login-pass"
            type="password"
            autoComplete="current-password"
            value={pass}
            onChange={(ev) => passSet(ev.target.value)}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={wait}>
          {wait ? '…' : 'suite'}
        </button>
      </form>
    </FormCard>
  );
}
