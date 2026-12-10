import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'features', label: 'Features' },
  { id: 'how', label: 'How It Works' },
  { id: 'teachers', label: 'Teachers' },
  { id: 'students', label: 'Students' },
  { id: 'about', label: 'About' },
];

export default function Navbar({ activeSection = 'home', user, onOpenAuth, onLogout }) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileProfileOpen, setMobileProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  function handleSectionClick(e, id) {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      e.preventDefault();
      navigate('/');
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    }
  }

  const initial = user?.username?.charAt(0).toUpperCase() || '?';
  const navClass = ['nav', scrolled ? 'scrolled' : '', mobileOpen ? 'open' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <header className={navClass} id="navbar">
      <div className="container nav-inner">
        <Link to="/" className="brand" aria-label="AssignCheck home">
          <svg viewBox="0 0 40 40" aria-hidden="true">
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
          AssignCheck
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={location.pathname === '/' && activeSection === item.id ? 'active' : ''}
              onClick={(e) => handleSectionClick(e, item.id)}
            >
              {item.label}
            </a>
          ))}
          {user && (
            <Link to="/analyze" className={location.pathname === '/analyze' ? 'active' : ''}>
              Analyze
            </Link>
          )}
        </nav>

        <div className="nav-actions">
          {!user ? (
            <>
              <button
                type="button"
                className="btn btn-ghost js-auth-open auth-logged-out"
                id="loginNavButton"
                onClick={() => onOpenAuth('login')}
              >
                Login
              </button>
              <button
                type="button"
                className="btn btn-primary js-auth-open auth-logged-out"
                id="signupNavButton"
                onClick={() => onOpenAuth('signup')}
              >
                Sign Up
              </button>
            </>
          ) : (
            <div ref={profileRef} className="profile-wrap show" id="profileWrap">
              <button
                type="button"
                className="pfp-btn"
                id="profileButton"
                aria-label="Open profile menu"
                aria-expanded={profileMenuOpen}
                onClick={() => setProfileMenuOpen((v) => !v)}
              >
                {initial}
              </button>
              <div className={`profile-menu${profileMenuOpen ? ' open' : ''}`} id="profileMenu">
                <Link to="/analyze" onClick={() => setProfileMenuOpen(false)}>
                  Analyze
                </Link>
                <Link to="/profile" id="profileLink" onClick={() => setProfileMenuOpen(false)}>
                  Profile
                </Link>
                <Link to="/history" id="historyLink" onClick={() => setProfileMenuOpen(false)}>
                  History
                </Link>
                <button
                  type="button"
                  className="logout-item"
                  id="logoutButton"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onLogout();
                  }}
                >
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          className="nav-toggle"
          id="navToggle"
          aria-label="Toggle menu"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((v) => !v)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      <div className="mobile-menu" id="mobileMenu">
        <nav aria-label="Mobile navigation">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={location.pathname === '/' && activeSection === item.id ? 'active' : ''}
              onClick={(e) => handleSectionClick(e, item.id)}
            >
              {item.label}
            </a>
          ))}
          {user && (
            <Link to="/analyze" onClick={() => setMobileOpen(false)}>
              Analyze
            </Link>
          )}
        </nav>

        <div className="mobile-cta">
          {!user ? (
            <>
              <button
                type="button"
                className="btn btn-ghost js-auth-open auth-logged-out"
                id="mobileLoginButton"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth('login');
                }}
              >
                Login
              </button>
              <button
                type="button"
                className="btn btn-primary js-auth-open auth-logged-out"
                id="mobileSignupButton"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenAuth('signup');
                }}
              >
                Sign Up
              </button>
            </>
          ) : (
            <div className="mobile-profile show" id="mobileProfileWrap">
              <button
                type="button"
                className="pfp-btn"
                id="mobileProfileButton"
                aria-label="Open profile menu"
                aria-expanded={mobileProfileOpen}
                onClick={() => setMobileProfileOpen((v) => !v)}
              >
                {initial}
              </button>
              <div className={`profile-menu${mobileProfileOpen ? ' open' : ''}`} id="mobileProfileMenu">
                <Link to="/analyze" onClick={() => setMobileOpen(false)}>
                  Analyze
                </Link>
                <Link to="/profile" onClick={() => setMobileOpen(false)}>
                  Profile
                </Link>
                <Link to="/history" onClick={() => setMobileOpen(false)}>
                  History
                </Link>
                <button
                  type="button"
                  className="logout-item"
                  id="mobileLogoutButton"
                  onClick={() => {
                    setMobileProfileOpen(false);
                    setMobileOpen(false);
                    onLogout();
                  }}
                >
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
