import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import EchoLogo from '../components/EchoLogo';
import authIllustration from '../assets/echo-auth-illustration.svg';
import './AuthPage.css';

export default function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    setFeedback(null);

    if (isRegister && !fullName.trim()) {
      setFeedback({ type: 'error', text: 'Please enter your full name.' });
      return;
    }

    if (!email.trim() || !password.trim()) {
      setFeedback({ type: 'error', text: 'Please fill in your email and password.' });
      return;
    }

    if (isRegister && password !== confirmPassword) {
      setFeedback({ type: 'error', text: 'Passwords do not match.' });
      return;
    }

    localStorage.setItem(
      'echo_user_preview',
      JSON.stringify({
        name: isRegister ? fullName.trim() : email.split('@')[0],
        email: email.trim(),
        rememberMe,
      }),
    );

    navigate('/dashboard');
  };

  const handleGoogleContinue = () => {
    localStorage.setItem(
      'echo_user_preview',
      JSON.stringify({
        name: 'ECHO Workspace',
        email: 'workspace@echo.ai',
        rememberMe: true,
      }),
    );
    navigate('/dashboard');
  };

  const handleForgotPassword = () => {
    setFeedback({
      type: 'info',
      text: 'Password reset will connect once backend authentication is enabled. You can sign in directly to open the workspace.',
    });
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        {/* Left Side: Clean Form matching reference image */}
        <div className="auth-form-col">
          <div className="auth-logo-wrap">
            <EchoLogo to="/" />
          </div>

          <div className="auth-header">
            <h1 className="auth-title">
              {isRegister ? 'Create your account' : 'Welcome back!'}
            </h1>
            <p className="auth-subtitle">
              {isRegister
                ? 'Start turning meeting transcripts into verified, tracked action.'
                : 'Pick up where you left off, and keep things moving.'}
            </p>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && (
              <div className="auth-input-wrap">
                <input
                  type="text"
                  className="auth-input"
                  placeholder="Full name"
                  aria-label="Full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="auth-input-wrap">
              <input
                type="email"
                className="auth-input"
                placeholder="name@company.com"
                aria-label="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="auth-input-wrap">
              <input
                type={showPassword ? 'text' : 'password'}
                className="auth-input auth-input--with-toggle"
                placeholder="Password"
                aria-label="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="auth-show-btn"
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>

            {isRegister && (
              <div className="auth-input-wrap">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="auth-input"
                  placeholder="Confirm password"
                  aria-label="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
            )}

            {!isRegister && (
              <div className="auth-options-row">
                <label className="auth-remember-label">
                  <input
                    type="checkbox"
                    className="auth-remember-checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span>Remember me</span>
                </label>

                <button
                  type="button"
                  className="auth-text-link"
                  onClick={handleForgotPassword}
                >
                  Forgot password?
                </button>
              </div>
            )}

            {feedback && (
              <div className={`auth-feedback auth-feedback--${feedback.type}`} role="alert">
                {feedback.text}
              </div>
            )}

            <button type="submit" className="auth-submit-btn">
              <span>{isRegister ? 'Create account' : 'Log in'}</span>
              <ArrowRight size={16} />
            </button>

            <div className="auth-divider">or</div>

            <button
              type="button"
              className="auth-google-btn"
              onClick={handleGoogleContinue}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#0F3D3E"
                  d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-1 2.3-2 3v2.5h3.2c1.9-1.7 3.1-4.3 3.1-7.3z"
                />
                <path
                  fill="#136F63"
                  d="M12 22c2.7 0 5-.9 6.7-2.4l-3.2-2.5c-.9.6-2.1 1-3.5 1-2.7 0-4.9-1.8-5.7-4.2H3v2.6C4.7 19.8 8.1 22 12 22z"
                />
                <path
                  fill="#F7B49C"
                  d="M6.3 13.9c-.2-.6-.3-1.2-.3-1.9s.1-1.3.3-1.9V7.5H3C2.4 8.8 2 10.4 2 12s.4 3.2 1 4.5l3.3-2.6z"
                />
                <path
                  fill="#F27059"
                  d="M12 5.9c1.5 0 2.8.5 3.9 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8.1 2 4.7 4.2 3 7.5l3.3 2.6c.8-2.4 3-4.2 5.7-4.2z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>
          </form>

          <p className="auth-switch-prompt">
            {isRegister ? 'Already have an Account?' : "Don't have an Account?"}
            <Link
              to={isRegister ? '/login' : '/register'}
              className="auth-switch-link"
            >
              {isRegister ? 'Log in' : 'Sign up'}
            </Link>
          </p>
        </div>

        {/* Right Side: Project-themed Illustration in ECHO Colour Palette */}
        <div className="auth-visual-col">
          <div className="auth-visual-frame">
            <img
              src={authIllustration}
              alt="ECHO AI Meeting Intelligence turning conversations into tasks"
              className="auth-illustration-img"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
