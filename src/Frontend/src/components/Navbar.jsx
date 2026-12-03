import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { getInitial } from "../utils/formatters";
import { BrandMark, Icon } from "./Icons";

export function Navbar({ variant = "inner", activeSection = "home" }) {
  const { user, isAuthenticated, openAuthModal, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileProfileOpen, setMobileProfileOpen] = useState(false);

  const profileWrapRef = useRef(null);
  const mobileProfileWrapRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setProfileOpen(false);
    setMobileProfileOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (profileWrapRef.current && !profileWrapRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
      if (mobileProfileWrapRef.current && !mobileProfileWrapRef.current.contains(e.target)) {
        setMobileProfileOpen(false);
      }
    };
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  const initial = getInitial(user?.username, user?.email);

  const handleSectionLink = (e, sectionId) => {
    setMobileOpen(false);
    if (location.pathname === "/") {
      e.preventDefault();
      const target = document.getElementById(sectionId);
      if (target) {
        target.scrollIntoView({ behavior: "smooth" });
      }
    } else {
      navigate(`/#${sectionId}`);
    }
  };

  const handleLogout = async () => {
    setProfileOpen(false);
    setMobileProfileOpen(false);
    setMobileOpen(false);
    await logout();
    if (location.pathname !== "/") {
      navigate("/");
    }
  };

  const navClass = [
    "nav",
    variant === "home" ? "nav--fixed" : "nav--sticky",
    scrolled ? "scrolled" : "",
    mobileOpen ? "open" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <header className={navClass} id="navbar">
      <div className="container nav-inner">
        <Link to="/" className="brand" aria-label="AssignCheck home">
          <BrandMark size={variant === "home" ? 38 : 34} />
          <span>AssignCheck</span>
        </Link>

        {variant === "home" ? (
          <nav className="nav-links" aria-label="Main navigation">
            <a
              href="#home"
              className={activeSection === "home" ? "active" : ""}
              onClick={(e) => handleSectionLink(e, "home")}
            >
              Home
            </a>
            <a
              href="#features"
              className={activeSection === "features" ? "active" : ""}
              onClick={(e) => handleSectionLink(e, "features")}
            >
              Features
            </a>
            <a
              href="#how"
              className={activeSection === "how" ? "active" : ""}
              onClick={(e) => handleSectionLink(e, "how")}
            >
              How It Works
            </a>
            <a
              href="#teachers"
              className={activeSection === "teachers" ? "active" : ""}
              onClick={(e) => handleSectionLink(e, "teachers")}
            >
              Teachers
            </a>
            <a
              href="#students"
              className={activeSection === "students" ? "active" : ""}
              onClick={(e) => handleSectionLink(e, "students")}
            >
              Students
            </a>
            <a
              href="#about"
              className={activeSection === "about" ? "active" : ""}
              onClick={(e) => handleSectionLink(e, "about")}
            >
              About
            </a>
          </nav>
        ) : (
          <nav className="nav-links" aria-label="Workspace navigation">
            <Link to="/" className={location.pathname === "/" ? "active" : ""}>
              Home
            </Link>
            <Link to="/check" className={location.pathname === "/check" ? "active" : ""}>
              Analyzer
            </Link>
            <Link to="/history" className={location.pathname === "/history" ? "active" : ""}>
              History
            </Link>
            <Link to="/report" className={location.pathname === "/report" ? "active" : ""}>
              Reports
            </Link>
            <Link to="/profile" className={location.pathname === "/profile" ? "active" : ""}>
              Profile
            </Link>
          </nav>
        )}

        <div className="nav-actions">
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} />
          </button>
          {!isAuthenticated ? (
            <>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => openAuthModal("login")}
              >
                Login
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => openAuthModal("signup")}
              >
                Sign Up
              </button>
            </>
          ) : (
            <div className="profile-wrap show" ref={profileWrapRef}>
              <button
                type="button"
                className="pfp-btn"
                aria-label="Open profile menu"
                aria-expanded={profileOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setProfileOpen((o) => !o);
                }}
              >
                {initial}
              </button>
              <div className={`profile-menu${profileOpen ? " open" : ""}`}>
                <div className="profile-menu-user">
                  <strong>{user?.username || "User"}</strong>
                  <span>{user?.email}</span>
                </div>
                <div className="profile-menu-divider" />
                <Link to="/check">Analyze Assignment</Link>
                <Link to="/profile">Profile</Link>
                <Link to="/history">History</Link>
                <Link to="/report">Latest Report</Link>
                <button type="button" className="logout-item" onClick={handleLogout}>
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          className="nav-toggle"
          aria-label="Toggle menu"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((o) => !o)}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>
      </div>

      <div className="mobile-menu">
        <nav aria-label="Mobile navigation">
          {variant === "home" ? (
            <>
              <a
                href="#home"
                className={activeSection === "home" ? "active" : ""}
                onClick={(e) => handleSectionLink(e, "home")}
              >
                Home
              </a>
              <a
                href="#features"
                className={activeSection === "features" ? "active" : ""}
                onClick={(e) => handleSectionLink(e, "features")}
              >
                Features
              </a>
              <a
                href="#how"
                className={activeSection === "how" ? "active" : ""}
                onClick={(e) => handleSectionLink(e, "how")}
              >
                How It Works
              </a>
              <a
                href="#teachers"
                className={activeSection === "teachers" ? "active" : ""}
                onClick={(e) => handleSectionLink(e, "teachers")}
              >
                Teachers
              </a>
              <a
                href="#students"
                className={activeSection === "students" ? "active" : ""}
                onClick={(e) => handleSectionLink(e, "students")}
              >
                Students
              </a>
              <a
                href="#about"
                className={activeSection === "about" ? "active" : ""}
                onClick={(e) => handleSectionLink(e, "about")}
              >
                About
              </a>
            </>
          ) : (
            <>
              <Link to="/">Home</Link>
              <Link to="/check" className={location.pathname === "/check" ? "active" : ""}>
                Analyzer
              </Link>
              <Link to="/history" className={location.pathname === "/history" ? "active" : ""}>
                History
              </Link>
              <Link to="/report" className={location.pathname === "/report" ? "active" : ""}>
                Reports
              </Link>
              <Link to="/profile" className={location.pathname === "/profile" ? "active" : ""}>
                Profile
              </Link>
            </>
          )}
        </nav>

        <div className="mobile-cta">
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} />
          </button>
          {!isAuthenticated ? (
            <>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setMobileOpen(false);
                  openAuthModal("login");
                }}
              >
                Login
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setMobileOpen(false);
                  openAuthModal("signup");
                }}
              >
                Sign Up
              </button>
            </>
          ) : (
            <div className="mobile-profile show" ref={mobileProfileWrapRef}>
              <button
                type="button"
                className="pfp-btn"
                aria-label="Open profile menu"
                aria-expanded={mobileProfileOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setMobileProfileOpen((o) => !o);
                }}
              >
                {initial}
              </button>
              <div className={`profile-menu${mobileProfileOpen ? " open" : ""}`}>
                <Link to="/check">Analyze Assignment</Link>
                <Link to="/profile">Profile</Link>
                <Link to="/history">History</Link>
                <Link to="/report">Latest Report</Link>
                <button type="button" className="logout-item" onClick={handleLogout}>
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
