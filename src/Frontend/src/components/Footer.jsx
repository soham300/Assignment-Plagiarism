import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { BrandMark } from "./Icons";

export function Footer() {
  const { openAuthModal, isAuthenticated } = useAuth();

  return (
    <footer className="footer">
      <div className="container foot-grid">
        <div className="foot-brand">
          <a href="#home" className="brand">
            <BrandMark size={38} />
            AssignCheck
          </a>
          <p>
            Assignment Similarity and Reference Evaluation System. Upload, compare and understand
            every submission — with evidence behind every score.
          </p>
          <div className="foot-fmts">
            <span>PDF</span>
            <span>DOCX</span>
            <span>TXT</span>
            <span>PPTX</span>
          </div>
        </div>
        <div className="foot-col">
          <h6>Product</h6>
          <a href="#home">Home</a>
          <a href="#features">Features</a>
          <a href="#how">How It Works</a>
          <a href="#report">Reports</a>
        </div>
        <div className="foot-col">
          <h6>Company</h6>
          <a href="#about">About</a>
          <a href="#teachers">For Teachers</a>
          <a href="#students">For Students</a>
        </div>
        <div className="foot-col">
          <h6>Account</h6>
          {!isAuthenticated ? (
            <>
              <button type="button" onClick={() => openAuthModal("login")}>
                Login
              </button>
              <button type="button" onClick={() => openAuthModal("signup")}>
                Sign Up
              </button>
            </>
          ) : (
            <>
              <Link to="/profile">Profile</Link>
              <Link to="/history">History</Link>
            </>
          )}
          <Link to="/check">Analyzer</Link>
        </div>
      </div>
      <div className="foot-bottom">
        <span>© 2026 AssignCheck. All rights reserved.</span>
        <span>Similarity analysis supports human review — it never replaces it.</span>
      </div>
    </footer>
  );
}
