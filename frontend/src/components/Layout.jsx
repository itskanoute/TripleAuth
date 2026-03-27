import { Link, Outlet } from 'react-router-dom';
import './Layout.css';

const links = [
  { to: '/register', label: 'Inscription' },
  { to: '/login', label: 'Connexion' },
  { to: '/dashboard', label: 'Journal' },
];

export default function Layout() {
  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="brand">
          Triple<span className="brand-accent">Auth</span>
        </Link>
        <nav className="nav">
          {links.map((item) => (
            <Link key={item.to} to={item.to}>
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
