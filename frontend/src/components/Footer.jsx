import { Link } from 'react-router-dom';
import EchoLogo from './EchoLogo';
import './Footer.css';

export default function Footer({ variant = 'workspace' }) {
  const currentYear = new Date().getFullYear();

  const links =
    variant === 'landing'
      ? [
          { type: 'anchor', href: '#product', label: 'Product' },
          { type: 'anchor', href: '#features', label: 'Features' },
          { type: 'anchor', href: '#how-it-works', label: 'How It Works' },
          { type: 'route', to: '/dashboard', label: 'Dashboard' },
        ]
      : [
          { type: 'route', to: '/dashboard', label: 'Dashboard' },
          { type: 'route', to: '/meetings', label: 'Meetings' },
          { type: 'route', to: '/tasks', label: 'Tasks' },
          { type: 'route', to: '/insights', label: 'Insights' },
          { type: 'route', to: '/integrations', label: 'Integrations' },
        ];

  return (
    <footer className="echo-footer">
      <div className="echo-container echo-footer-inner">
        <EchoLogo to="/" size="sm" />

        <nav className="echo-footer-links" aria-label="Footer navigation">
          {links.map((item) =>
            item.type === 'anchor' ? (
              <a key={item.label} href={item.href}>
                {item.label}
              </a>
            ) : (
              <Link key={item.label} to={item.to}>
                {item.label}
              </Link>
            ),
          )}
        </nav>

        <p className="echo-footer-copy">
          © {currentYear} ECHO. Every meeting, remembered.
        </p>
      </div>
    </footer>
  );
}
