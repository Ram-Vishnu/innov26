import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  CheckSquare,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  PlugZap,
  RefreshCw,
  User,
  Video,
  X,
} from 'lucide-react';
import EchoLogo from './EchoLogo';
import './Navbar.css';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/meetings', label: 'Meetings', icon: Video },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/insights', label: 'Insights', icon: BarChart3 },
  { to: '/integrations', label: 'Integrations', icon: PlugZap },
];

function getStoredUser() {
  try {
    const raw = localStorage.getItem('echo_user_preview');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.name) {
        return {
          name: parsed.name,
          email: parsed.email || 'workspace@echo.ai',
        };
      }
    }
  } catch {
    // ignore malformed storage
  }
  return { name: 'Ananya Rao', email: 'ananya@echo.ai' };
}

export default function DashboardNavbar({
  health,
  isOfflineMode,
  isRefreshing,
  onRefresh,
}) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [user] = useState(() => getStoredUser());
  const profileRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    }

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setProfileOpen(false);
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('echo_user_preview');
    setProfileOpen(false);
    setMenuOpen(false);
    navigate('/');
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
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `navbar-link ${isActive ? 'is-active' : ''}`}
            >
              <Icon size={16} />
              <span>{label}</span>
            </NavLink>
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

          {/* Profile Button + Dropdown */}
          <div className="profile-menu-wrap" ref={profileRef}>
            <button
              type="button"
              className="profile-trigger-btn"
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              aria-label="Open profile menu"
              onClick={() => setProfileOpen((prev) => !prev)}
            >
              <span className="profile-avatar-circle" aria-hidden="true">
                <User size={15} />
              </span>
              <span className="profile-trigger-label">Profile</span>
              <ChevronDown
                size={14}
                className={`profile-chevron ${profileOpen ? 'is-open' : ''}`}
              />
            </button>

            {profileOpen && (
              <div className="profile-dropdown" role="menu">
                <div className="profile-dropdown-header">
                  <div className="profile-dropdown-avatar" aria-hidden="true">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="profile-dropdown-meta">
                    <div className="profile-dropdown-name">{user.name}</div>
                    <div className="profile-dropdown-email">{user.email}</div>
                  </div>
                </div>

                <div className="profile-dropdown-divider" />

                <button
                  type="button"
                  role="menuitem"
                  className="profile-logout-btn"
                  onClick={handleLogout}
                >
                  <LogOut size={15} />
                  <span>Logout</span>
                </button>
              </div>
            )}
          </div>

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
        {navItems.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `navbar-link ${isActive ? 'is-active' : ''}`}
            onClick={() => setMenuOpen(false)}
          >
            <Icon size={16} />
            <span>{label}</span>
          </NavLink>
        ))}

        <div className="mobile-profile-box">
          <div className="profile-dropdown-name">{user.name}</div>
          <button type="button" className="profile-logout-btn" onClick={handleLogout}>
            <LogOut size={15} />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
