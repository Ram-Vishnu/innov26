import { useState } from 'react';
import {
  BarChart3,
  CheckSquare,
  LayoutDashboard,
  Menu,
  RefreshCw,
  Video,
  X,
} from 'lucide-react';
import EchoLogo from './EchoLogo';
import './Navbar.css';

const navItems = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'meetings', label: 'Meetings', icon: Video },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
];

export default function DashboardNavbar({
  activeSection,
  onSelectSection,
  health,
  isOfflineMode,
  isRefreshing,
  onRefresh,
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleNavClick = (sectionId) => {
    onSelectSection(sectionId);
    setMenuOpen(false);
  };

  let statusLabel = 'Checking API...';
  let statusTone = 'neutral';
  if (isOfflineMode) {
    statusLabel = 'Offline Preview';
    statusTone = 'coral';
  } else if (health) {
    statusLabel = health.gemini_configured ? 'API & Gemini Ready' : 'API Connected (No Gemini Key)';
    statusTone = health.gemini_configured ? 'teal' : 'peach';
  }

  return (
    <header className="top-navbar top-navbar--dashboard">
      <div className="echo-container top-navbar-inner">
        <EchoLogo to="/" />

        <nav className="dashboard-nav-links" aria-label="Dashboard Navigation">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`navbar-link ${activeSection === id ? 'is-active' : ''}`}
              onClick={() => handleNavClick(id)}
            >
              <Icon size={16} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="navbar-actions">
          <span className={`api-status-pill api-status-pill--${statusTone}`} title="Backend status">
            <span className="api-status-dot" aria-hidden="true" />
            <span>{statusLabel}</span>
          </span>

          <button
            type="button"
            className="navbar-icon-btn"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Refresh tasks from backend"
            title="Refresh from backend"
          >
            <RefreshCw size={16} className={isRefreshing ? 'is-spinning' : ''} />
          </button>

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
      </div>

      <div className={`mobile-drawer ${menuOpen ? 'is-open' : ''}`}>
        {navItems.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            className={`navbar-link ${activeSection === id ? 'is-active' : ''}`}
            onClick={() => handleNavClick(id)}
          >
            <Icon size={16} />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </header>
  );
}
