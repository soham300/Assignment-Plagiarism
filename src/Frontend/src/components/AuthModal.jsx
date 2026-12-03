import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useNotification } from "../context/NotificationContext";
import { BrandMark, Icon } from "./Icons";

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function AuthModal() {
  const { authModal, closeAuthModal, switchAuthPanel, login, signup } = useAuth();
  const { showCustomAlert } = useNotification();

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupConfirm, setSignupConfirm] = useState("");

  const [resetEmail, setResetEmail] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirm, setResetConfirm] = useState("");

  const [showPw, setShowPw] = useState({});
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const loginEmailRef = useRef(null);
  const signupNameRef = useRef(null);
  const resetEmailRef = useRef(null);

  useEffect(() => {
    if (authModal.open) {
      document.body.classList.add("modal-open");
      setErrors({});
      requestAnimationFrame(() => {
        if (authModal.panel === "login") loginEmailRef.current?.focus();
        if (authModal.panel === "signup") signupNameRef.current?.focus();
        if (authModal.panel === "reset") resetEmailRef.current?.focus();
      });
    } else {
      document.body.classList.remove("modal-open");
    }
    return () => document.body.classList.remove("modal-open");
  }, [authModal.open, authModal.panel]);

  useEffect(() => {
    if (!authModal.open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        closeAuthModal();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [authModal.open, closeAuthModal]);

  const clearError = (field) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const togglePw = (id) => {
    setShowPw((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    const email = loginEmail.trim().toLowerCase();

    if (!email || !isValidEmail(email)) nextErrors.loginEmail = true;
    if (!loginPassword) nextErrors.loginPassword = true;

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      await showCustomAlert("Please enter email and password.", "warning");
      return;
    }

    setSubmitting(true);
    try {
      await login(email, loginPassword);
      setLoginPassword("");
    } catch (err) {
      await showCustomAlert(err.message || "Invalid email or password.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    const name = signupName.trim();
    const email = signupEmail.trim().toLowerCase();
    const password = signupPassword.trim();
    const confirm = signupConfirm.trim();

    if (!name) nextErrors.signupName = true;
    if (!email || !isValidEmail(email)) nextErrors.signupEmail = true;
    if (password.length < 6) nextErrors.signupPassword = true;
    if (!confirm || password !== confirm) nextErrors.signupConfirm = true;

    if (!name || !email || !password || !confirm) {
      setErrors(nextErrors);
      await showCustomAlert("Please fill all fields.", "warning");
      return;
    }

    if (password.length < 6) {
      setErrors(nextErrors);
      await showCustomAlert("Password must contain at least 6 characters.", "warning");
      return;
    }

    if (password !== confirm) {
      setErrors(nextErrors);
      await showCustomAlert("Passwords do not match.", "warning");
      return;
    }

    setSubmitting(true);
    try {
      await signup({ username: name, email, password });
      setSignupName("");
      setSignupEmail("");
      setSignupPassword("");
      setSignupConfirm("");
      setLoginEmail(email);
    } catch (err) {
      if (err.status === 409) {
        await showCustomAlert(err.message || "An account with this email already exists.", "warning");
        setSignupName("");
        setSignupEmail("");
        setSignupPassword("");
        setSignupConfirm("");
        switchAuthPanel("login");
      } else {
        await showCustomAlert(err.message || "Unable to create account. Please try again.", "error");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    const email = resetEmail.trim().toLowerCase();

    if (!email || !isValidEmail(email)) nextErrors.resetEmail = true;
    if (resetPassword.length < 6) nextErrors.resetPassword = true;
    if (!resetConfirm || resetPassword !== resetConfirm) nextErrors.resetConfirm = true;

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    await showCustomAlert(
      "Password reset requests are simulated in this demo. Please log in with your existing credentials or create a new account.",
      "info"
    );
    switchAuthPanel("login");
  };

  return (
    <div
      className={`auth-modal${authModal.open ? " open" : ""}`}
      aria-hidden={!authModal.open}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
    >
      <div className="auth-card" role="dialog" aria-modal="true" aria-labelledby="authModalTitle">
        <button
          className="auth-close"
          type="button"
          aria-label="Close dialog"
          onClick={closeAuthModal}
        >
          <Icon name="x" />
        </button>

        {/* LOGIN PANEL */}
        {authModal.panel === "login" && (
          <div className="auth-panel active">
            <div className="auth-brand" aria-hidden="true">
              <BrandMark size={36} />
            </div>
            <h3 id="authModalTitle">Welcome Back</h3>
            <p className="auth-sub">Sign in to continue to AssignCheck.</p>

            <form className="auth-form" onSubmit={handleLoginSubmit} noValidate>
              <div className={`auth-field${errors.loginEmail ? " error" : ""}`}>
                <label htmlFor="loginEmail">Email Address</label>
                <div className="input-wrap">
                  <input
                    ref={loginEmailRef}
                    type="email"
                    id="loginEmail"
                    placeholder="Enter your email"
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => {
                      setLoginEmail(e.target.value);
                      clearError("loginEmail");
                    }}
                  />
                </div>
                <span className="field-msg">Please enter a valid email address.</span>
              </div>

              <div className={`auth-field has-toggle${errors.loginPassword ? " error" : ""}`}>
                <label htmlFor="loginPassword">Password</label>
                <div className="input-wrap">
                  <input
                    type={showPw.loginPassword ? "text" : "password"}
                    id="loginPassword"
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      clearError("loginPassword");
                    }}
                  />
                  <button
                    type="button"
                    className={`pw-toggle${showPw.loginPassword ? " showing" : ""}`}
                    aria-label={showPw.loginPassword ? "Hide password" : "Show password"}
                    onClick={() => togglePw("loginPassword")}
                  >
                    <Icon name="eye" className="ic ic-on" />
                    <Icon name="eyeOff" className="ic ic-off" />
                  </button>
                </div>
                <span className="field-msg">Please enter your password.</span>
              </div>

              <div className="auth-row">
                <label className="remember">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />{" "}
                  Remember me
                </label>
                <button
                  type="button"
                  className="forgot"
                  onClick={() => switchAuthPanel("reset")}
                >
                  Forgot Password?
                </button>
              </div>

              <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                {submitting ? "Signing in..." : "Login"}
              </button>
            </form>

            <div className="auth-switch">
              Don&apos;t have an account?
              <button type="button" onClick={() => switchAuthPanel("signup")}>
                Sign Up
              </button>
            </div>
            <p className="auth-note">Sign in with your AssignCheck account to save reports.</p>
          </div>
        )}

        {/* SIGN UP PANEL */}
        {authModal.panel === "signup" && (
          <div className="auth-panel active">
            <div className="auth-brand" aria-hidden="true">
              <BrandMark size={36} />
            </div>
            <h3 id="authModalTitle">Create Your Account</h3>
            <p className="auth-sub">Join AssignCheck and start analyzing assignments.</p>

            <form className="auth-form" onSubmit={handleSignupSubmit} noValidate>
              <div className={`auth-field${errors.signupName ? " error" : ""}`}>
                <label htmlFor="signupName">Full Name</label>
                <div className="input-wrap">
                  <input
                    ref={signupNameRef}
                    type="text"
                    id="signupName"
                    placeholder="Enter your name"
                    autoComplete="name"
                    value={signupName}
                    onChange={(e) => {
                      setSignupName(e.target.value);
                      clearError("signupName");
                    }}
                  />
                </div>
                <span className="field-msg">Please enter your full name.</span>
              </div>

              <div className={`auth-field${errors.signupEmail ? " error" : ""}`}>
                <label htmlFor="signupEmail">Email Address</label>
                <div className="input-wrap">
                  <input
                    type="email"
                    id="signupEmail"
                    placeholder="Enter your email"
                    autoComplete="email"
                    value={signupEmail}
                    onChange={(e) => {
                      setSignupEmail(e.target.value);
                      clearError("signupEmail");
                    }}
                  />
                </div>
                <span className="field-msg">Please enter a valid email address.</span>
              </div>

              <div className={`auth-field has-toggle${errors.signupPassword ? " error" : ""}`}>
                <label htmlFor="signupPassword">Password</label>
                <div className="input-wrap">
                  <input
                    type={showPw.signupPassword ? "text" : "password"}
                    id="signupPassword"
                    placeholder="Create a password"
                    autoComplete="new-password"
                    value={signupPassword}
                    onChange={(e) => {
                      setSignupPassword(e.target.value);
                      clearError("signupPassword");
                    }}
                  />
                  <button
                    type="button"
                    className={`pw-toggle${showPw.signupPassword ? " showing" : ""}`}
                    aria-label={showPw.signupPassword ? "Hide password" : "Show password"}
                    onClick={() => togglePw("signupPassword")}
                  >
                    <Icon name="eye" className="ic ic-on" />
                    <Icon name="eyeOff" className="ic ic-off" />
                  </button>
                </div>
                <span className="field-msg">Password must be at least 6 characters.</span>
              </div>

              <div className={`auth-field has-toggle${errors.signupConfirm ? " error" : ""}`}>
                <label htmlFor="signupConfirm">Confirm Password</label>
                <div className="input-wrap">
                  <input
                    type={showPw.signupConfirm ? "text" : "password"}
                    id="signupConfirm"
                    placeholder="Confirm your password"
                    autoComplete="new-password"
                    value={signupConfirm}
                    onChange={(e) => {
                      setSignupConfirm(e.target.value);
                      clearError("signupConfirm");
                    }}
                  />
                  <button
                    type="button"
                    className={`pw-toggle${showPw.signupConfirm ? " showing" : ""}`}
                    aria-label={showPw.signupConfirm ? "Hide password" : "Show password"}
                    onClick={() => togglePw("signupConfirm")}
                  >
                    <Icon name="eye" className="ic ic-on" />
                    <Icon name="eyeOff" className="ic ic-off" />
                  </button>
                </div>
                <span className="field-msg">Passwords do not match.</span>
              </div>

              <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
                {submitting ? "Creating Account..." : "Create Account"}
              </button>
            </form>

            <div className="auth-switch">
              Already have an account?
              <button type="button" onClick={() => switchAuthPanel("login")}>
                Login
              </button>
            </div>
            <p className="auth-note">Your uploaded assignments and reports are linked to your account.</p>
          </div>
        )}

        {/* RESET PASSWORD PANEL */}
        {authModal.panel === "reset" && (
          <div className="auth-panel active">
            <div className="auth-brand" aria-hidden="true">
              <BrandMark size={36} />
            </div>
            <h3 id="authModalTitle">Reset Your Password</h3>
            <p className="auth-sub">Enter your email and create a new password.</p>

            <form className="auth-form" onSubmit={handleResetSubmit} noValidate>
              <div className={`auth-field${errors.resetEmail ? " error" : ""}`}>
                <label htmlFor="resetEmail">Email Address</label>
                <div className="input-wrap">
                  <input
                    ref={resetEmailRef}
                    type="email"
                    id="resetEmail"
                    placeholder="Enter your registered email"
                    autoComplete="email"
                    value={resetEmail}
                    onChange={(e) => {
                      setResetEmail(e.target.value);
                      clearError("resetEmail");
                    }}
                  />
                </div>
                <span className="field-msg">Please enter a valid email address.</span>
              </div>

              <div className={`auth-field has-toggle${errors.resetPassword ? " error" : ""}`}>
                <label htmlFor="resetPassword">New Password</label>
                <div className="input-wrap">
                  <input
                    type={showPw.resetPassword ? "text" : "password"}
                    id="resetPassword"
                    placeholder="Create a new password"
                    autoComplete="new-password"
                    value={resetPassword}
                    onChange={(e) => {
                      setResetPassword(e.target.value);
                      clearError("resetPassword");
                    }}
                  />
                  <button
                    type="button"
                    className={`pw-toggle${showPw.resetPassword ? " showing" : ""}`}
                    aria-label={showPw.resetPassword ? "Hide password" : "Show password"}
                    onClick={() => togglePw("resetPassword")}
                  >
                    <Icon name="eye" className="ic ic-on" />
                    <Icon name="eyeOff" className="ic ic-off" />
                  </button>
                </div>
                <span className="field-msg">Password must be at least 6 characters.</span>
              </div>

              <div className={`auth-field has-toggle${errors.resetConfirm ? " error" : ""}`}>
                <label htmlFor="resetConfirm">Confirm New Password</label>
                <div className="input-wrap">
                  <input
                    type={showPw.resetConfirm ? "text" : "password"}
                    id="resetConfirm"
                    placeholder="Confirm your new password"
                    autoComplete="new-password"
                    value={resetConfirm}
                    onChange={(e) => {
                      setResetConfirm(e.target.value);
                      clearError("resetConfirm");
                    }}
                  />
                  <button
                    type="button"
                    className={`pw-toggle${showPw.resetConfirm ? " showing" : ""}`}
                    aria-label={showPw.resetConfirm ? "Hide password" : "Show password"}
                    onClick={() => togglePw("resetConfirm")}
                  >
                    <Icon name="eye" className="ic ic-on" />
                    <Icon name="eyeOff" className="ic ic-off" />
                  </button>
                </div>
                <span className="field-msg">Passwords do not match.</span>
              </div>

              <button type="submit" className="btn btn-primary btn-block">
                Reset Password
              </button>
            </form>

            <div className="auth-switch">
              Remember your password?
              <button type="button" onClick={() => switchAuthPanel("login")}>
                Back to Login
              </button>
            </div>
            <p className="auth-note">Password recovery is available in this frontend demo.</p>
          </div>
        )}
      </div>
    </div>
  );
}
