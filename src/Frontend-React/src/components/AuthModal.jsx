import { useEffect, useRef, useState } from 'react';
import { loginUser, signupUser } from '../utils/auth';

function BrandMark() {
  return (
    <div className="auth-brand" aria-hidden="true">
      <svg viewBox="0 0 40 40">
        <rect x="2" y="2" width="36" height="36" rx="11" fill="#4f46e5" />
        <path
          d="M14.5 9.5h7l6 6v13a1.6 1.6 0 0 1-1.6 1.6H14.5a1.6 1.6 0 0 1-1.6-1.6V11.1a1.6 1.6 0 0 1 1.6-1.6z"
          fill="#fff"
        />
        <path d="M21.5 9.5v4.9a1.1 1.1 0 0 0 1.1 1.1h4.9" fill="#c9caf5" />
        <path
          d="M16.6 22.6l2.9 2.9 5.6-6"
          stroke="#4f46e5"
          strokeWidth="2.6"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

function PasswordToggle({ visible, onToggle }) {
  return (
    <button
      type="button"
      className="pw-toggle"
      aria-label={visible ? 'Hide password' : 'Show password'}
      onClick={onToggle}
    >
      <svg className="ic ic-on">
        <use href="#i-eye" />
      </svg>
      <svg className="ic ic-off">
        <use href="#i-eye-off" />
      </svg>
    </button>
  );
}

export default function AuthModal({ isOpen, panel, onSwitchPanel, onClose, onLoginSuccess, showAlert }) {
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);

  const [signupName, setSignupName] = useState('');
  const [signupRole, setSignupRole] = useState('student');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirm, setSignupConfirm] = useState('');

  const [resetEmail, setResetEmail] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');

  const [showPw, setShowPw] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const firstInputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('modal-open');
      requestAnimationFrame(() => firstInputRef.current?.focus());
    } else {
      document.body.classList.remove('modal-open');
    }
    return () => document.body.classList.remove('modal-open');
  }, [isOpen, panel]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const togglePw = (key) => setShowPw((prev) => ({ ...prev, [key]: !prev[key] }));

  async function handleLoginSubmit(e) {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword) {
      showAlert('Please enter email and password.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      await loginUser({ email: loginEmail, password: loginPassword });
      showAlert('Login successful!', 'success');
      await onLoginSuccess();
      onClose();
    } catch (err) {
      showAlert(err.message || 'Unable to login. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignupSubmit(e) {
    e.preventDefault();
    if (!signupName.trim() || !signupEmail.trim() || !signupPassword.trim() || !signupConfirm.trim()) {
      showAlert('Please fill all fields.', 'warning');
      return;
    }
    if (signupPassword.trim().length < 6) {
      showAlert('Password must contain at least 6 characters.', 'warning');
      return;
    }
    if (signupPassword.trim() !== signupConfirm.trim()) {
      showAlert('Passwords do not match.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      await signupUser({
        username: signupName,
        email: signupEmail,
        password: signupPassword,
      });
      showAlert('Account created successfully! Please login.', 'success');
      setSignupName('');
      setSignupEmail('');
      setSignupPassword('');
      setSignupConfirm('');
      onSwitchPanel('login');
    } catch (err) {
      if (err.status === 409) {
        showAlert(err.message, 'warning');
        setSignupName('');
        setSignupEmail('');
        setSignupPassword('');
        setSignupConfirm('');
        onSwitchPanel('login');
      } else {
        showAlert(err.message || 'Unable to create account. Please try again.', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetSubmit(e) {
    e.preventDefault();
    if (!resetEmail.trim() || resetPassword.length < 6 || resetPassword !== resetConfirm) {
      showAlert('Please enter a valid email and matching passwords (min 6 characters).', 'warning');
      return;
    }
    showAlert('Password recovery is available in this frontend demo.', 'info');
    onSwitchPanel('login');
  }

  return (
    <div
      className={`auth-modal${isOpen ? ' open' : ''}`}
      id="authModal"
      aria-hidden={!isOpen}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="auth-card" id="authCard" role="dialog" aria-modal="true" aria-labelledby="authTitleLogin">
        <button className="auth-close" id="authClose" type="button" aria-label="Close dialog" onClick={onClose}>
          <svg className="ic">
            <use href="#i-x" />
          </svg>
        </button>

        {/* LOGIN PANEL */}
        <div className={`auth-panel${panel === 'login' ? ' active' : ''}`} id="loginPanel">
          <BrandMark />
          <h3 id="authTitleLogin">Welcome Back</h3>
          <p className="auth-sub">Sign in to continue to AssignCheck.</p>

          <form className="auth-form" id="loginForm" noValidate onSubmit={handleLoginSubmit}>
            <div className="auth-field" id="loginEmailField">
              <label htmlFor="loginEmail">Email Address</label>
              <div className="input-wrap">
                <input
                  ref={panel === 'login' ? firstInputRef : null}
                  type="email"
                  id="loginEmail"
                  placeholder="Enter your email"
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                />
              </div>
              <span className="field-msg">Please enter a valid email address.</span>
            </div>

            <div className="auth-field has-toggle" id="loginPasswordField">
              <label htmlFor="loginPassword">Password</label>
              <div className="input-wrap">
                <input
                  type={showPw.login ? 'text' : 'password'}
                  id="loginPassword"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                />
                <PasswordToggle visible={!!showPw.login} onToggle={() => togglePw('login')} />
              </div>
              <span className="field-msg">Please enter your password.</span>
            </div>

            <div className="auth-row">
              <label className="remember">
                <input
                  type="checkbox"
                  id="rememberMe"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />{' '}
                Remember me
              </label>
              <a
                href="#reset"
                className="forgot"
                id="forgotLink"
                onClick={(e) => {
                  e.preventDefault();
                  onSwitchPanel('reset');
                }}
              >
                Forgot Password?
              </a>
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? 'Logging in...' : 'Login'}
            </button>
          </form>

          <div className="auth-switch">
            Don&apos;t have an account?
            <button type="button" onClick={() => onSwitchPanel('signup')}>
              Sign Up
            </button>
          </div>
          <p className="auth-note">Authentication is ready for this frontend demo.</p>
        </div>

        {/* SIGN UP PANEL */}
        <div className={`auth-panel${panel === 'signup' ? ' active' : ''}`} id="signupPanel">
          <BrandMark />
          <h3 id="authTitleSignup">Create Your Account</h3>
          <p className="auth-sub">Join AssignCheck and start analyzing assignments.</p>

          <form className="auth-form" id="signupForm" noValidate onSubmit={handleSignupSubmit}>
            <div className="auth-field" id="signupNameField">
              <label htmlFor="signupName">Full Name</label>
              <div className="input-wrap">
                <input
                  ref={panel === 'signup' ? firstInputRef : null}
                  type="text"
                  id="signupName"
                  placeholder="Enter your name"
                  autoComplete="name"
                  value={signupName}
                  onChange={(e) => setSignupName(e.target.value)}
                />
              </div>
              <span className="field-msg">Please enter your full name.</span>
            </div>

            <div className="auth-field" id="signupRoleField">
              <label>Select Account Type</label>
              <div className="role-selector">
                <label className="role-option">
                  <input
                    type="radio"
                    name="role"
                    value="student"
                    checked={signupRole === 'student'}
                    onChange={() => setSignupRole('student')}
                  />
                  <span>Student</span>
                </label>
                <label className="role-option">
                  <input
                    type="radio"
                    name="role"
                    value="teacher"
                    checked={signupRole === 'teacher'}
                    onChange={() => setSignupRole('teacher')}
                  />
                  <span>Teacher</span>
                </label>
              </div>
            </div>

            <div className="auth-field" id="signupEmailField">
              <label htmlFor="signupEmail">Email Address</label>
              <div className="input-wrap">
                <input
                  type="email"
                  id="signupEmail"
                  placeholder="Enter your email"
                  autoComplete="email"
                  value={signupEmail}
                  onChange={(e) => setSignupEmail(e.target.value)}
                />
              </div>
              <span className="field-msg">Please enter a valid email address.</span>
            </div>

            <div className="auth-field has-toggle" id="signupPasswordField">
              <label htmlFor="signupPassword">Password</label>
              <div className="input-wrap">
                <input
                  type={showPw.signup ? 'text' : 'password'}
                  id="signupPassword"
                  placeholder="Create a password"
                  autoComplete="new-password"
                  value={signupPassword}
                  onChange={(e) => setSignupPassword(e.target.value)}
                />
                <PasswordToggle visible={!!showPw.signup} onToggle={() => togglePw('signup')} />
              </div>
              <span className="field-msg">Password must be at least 6 characters.</span>
            </div>

            <div className="auth-field has-toggle" id="signupConfirmField">
              <label htmlFor="signupConfirm">Confirm Password</label>
              <div className="input-wrap">
                <input
                  type={showPw.signupConfirm ? 'text' : 'password'}
                  id="signupConfirm"
                  placeholder="Confirm your password"
                  autoComplete="new-password"
                  value={signupConfirm}
                  onChange={(e) => setSignupConfirm(e.target.value)}
                />
                <PasswordToggle
                  visible={!!showPw.signupConfirm}
                  onToggle={() => togglePw('signupConfirm')}
                />
              </div>
              <span className="field-msg">Passwords do not match.</span>
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>

          <div className="auth-switch">
            Already have an account?
            <button type="button" onClick={() => onSwitchPanel('login')}>
              Login
            </button>
          </div>
          <p className="auth-note">Authentication is ready for this frontend demo.</p>
        </div>

        {/* RESET PASSWORD PANEL */}
        <div className={`auth-panel${panel === 'reset' ? ' active' : ''}`} id="resetPanel">
          <BrandMark />
          <h3 id="authTitleReset">Reset Your Password</h3>
          <p className="auth-sub">Enter your email and create a new password.</p>

          <form className="auth-form" id="resetForm" noValidate onSubmit={handleResetSubmit}>
            <div className="auth-field" id="resetEmailField">
              <label htmlFor="resetEmail">Email Address</label>
              <div className="input-wrap">
                <input
                  ref={panel === 'reset' ? firstInputRef : null}
                  type="email"
                  id="resetEmail"
                  placeholder="Enter your registered email"
                  autoComplete="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                />
              </div>
              <span className="field-msg">Please enter a valid email address.</span>
            </div>

            <div className="auth-field has-toggle" id="resetPasswordField">
              <label htmlFor="resetPassword">New Password</label>
              <div className="input-wrap">
                <input
                  type={showPw.reset ? 'text' : 'password'}
                  id="resetPassword"
                  placeholder="Create a new password"
                  autoComplete="new-password"
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                />
                <PasswordToggle visible={!!showPw.reset} onToggle={() => togglePw('reset')} />
              </div>
              <span className="field-msg">Password must be at least 6 characters.</span>
            </div>

            <div className="auth-field has-toggle" id="resetConfirmField">
              <label htmlFor="resetConfirm">Confirm New Password</label>
              <div className="input-wrap">
                <input
                  type={showPw.resetConfirm ? 'text' : 'password'}
                  id="resetConfirm"
                  placeholder="Confirm your new password"
                  autoComplete="new-password"
                  value={resetConfirm}
                  onChange={(e) => setResetConfirm(e.target.value)}
                />
                <PasswordToggle
                  visible={!!showPw.resetConfirm}
                  onToggle={() => togglePw('resetConfirm')}
                />
              </div>
              <span className="field-msg">Passwords do not match.</span>
            </div>

            <button type="submit" className="btn btn-primary btn-block">
              Reset Password
            </button>
          </form>

          <div className="auth-switch">
            Remember your password?
            <button type="button" onClick={() => onSwitchPanel('login')}>
              Back to Login
            </button>
          </div>
          <p className="auth-note">Password recovery is available in this frontend demo.</p>
        </div>
      </div>
    </div>
  );
}

