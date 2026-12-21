import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import EchoLogo from './EchoLogo';
import './Navbar.css';

export default function LandingNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="top-navbar">
      <div className="echo-container top-navbar-inner">
        <EchoLogo to="/" />

        <nav className="navbar-right-group" aria-label="Primary Navigation">
          <ul className="navbar-links">
            <li>
              <a href="#product" className="navbar-link">
                Product
              </a>
            </li>
            <li>
              <a href="#features" className="navbar-link">
                Features
              </a>
            </li>
            <li>
              <a href="#how-it-works" className="navbar-link">
                How It Works
              </a>
            </li>
          </ul>

          <div className="navbar-actions">
            <Link to="/dashboard" className="navbar-login-btn">
              Dashboard
            </Link>
            <Link to="/dashboard" className="btn btn-primary btn-sm">
              Get Started
            </Link>
          </div>
        </nav>

        <button
          type="button"
          className="mobile-menu-toggle"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <div className={`mobile-drawer ${menuOpen ? 'is-open' : ''}`}>
        <a href="#product" className="navbar-link" onClick={closeMenu}>
          Product
        </a>
        <a href="#features" className="navbar-link" onClick={closeMenu}>
          Features
        </a>
        <a href="#how-it-works" className="navbar-link" onClick={closeMenu}>
          How It Works
        </a>
        <Link to="/dashboard" className="navbar-login-btn" onClick={closeMenu}>
          Dashboard
        </Link>
        <Link to="/dashboard" className="btn btn-primary btn-sm" onClick={closeMenu}>
          Get Started
        </Link>
      </div>
    </header>
  );
}
