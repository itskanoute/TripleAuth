import { Link } from 'react-router-dom';
import FormCard from '../components/FormCard';

const blurb = [
  'mdp bcrypt + jwt en fin de parcours',
  'webauthn côté navigateur, vérif serveur',
  'rate limit login + lock après 5 ratés',
];

export default function HomePage() {
  return (
    <FormCard
      title="TripleAuth"
      subtitle="3 facteurs : mot de passe, OTP, biométrie/passkey. Logs côté API."
      footer={
        <>
          <Link to="/register">créer</Link>
          {' · '}
          <Link to="/login">entrer</Link>
        </>
      }
    >
      <ul className="home-list">
        {blurb.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </FormCard>
  );
}
