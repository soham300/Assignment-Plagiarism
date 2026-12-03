import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useNotification } from "../context/NotificationContext";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { Icon } from "../components/Icons";
import { HeroStage } from "../components/home/HeroStage";
import { ReportPreview } from "../components/home/ReportPreview";
import { TeacherStage } from "../components/home/TeacherStage";
import { StudentStage } from "../components/home/StudentStage";
import "../styles/home.css";

const FEATURES = [
  {
    icon: "file",
    title: "Multi-Format File Support",
    desc: "Upload PDF, DOCX, TXT and PPTX files — AssignCheck reads assignments in the formats your class already uses.",
    delay: "0s",
  },
  {
    icon: "users",
    title: "Student-to-Student Comparison",
    desc: "Identify overlapping content between submissions and see exactly which passages appear in more than one file.",
    delay: "0.08s",
  },
  {
    icon: "book",
    title: "Teacher Reference Matching",
    desc: "Compare submissions against teacher-provided reference answers with a dedicated Reference Match score.",
    delay: "0.16s",
  },
  {
    icon: "percent",
    title: "Similarity Scoring",
    desc: "Generate clear percentage-based similarity results that are easy to read, compare and explain.",
    delay: "0.24s",
  },
  {
    icon: "pen",
    title: "Match Highlighting",
    desc: "Show exactly which phrases or sentences match — highlighted right inside the original document text.",
    delay: "0.32s",
  },
  {
    icon: "layers",
    title: "Source-Based Results",
    desc: "Use numbered and color-coded sources to show where every match originates, at a glance.",
    delay: "0.4s",
  },
];

const STEPS = [
  {
    num: 1,
    icon: "upload",
    title: "Upload",
    desc: "Upload assignments or reference answers in PDF, DOCX, TXT or PPTX format.",
    delay: "0s",
  },
  {
    num: 2,
    icon: "type",
    title: "Extract",
    desc: "Extract and process text from every page and slide automatically.",
    delay: "0.1s",
  },
  {
    num: 3,
    icon: "repeat",
    title: "Compare",
    desc: "Compare text using n-grams and similarity techniques across all sources.",
    delay: "0.2s",
  },
  {
    num: 4,
    icon: "chart",
    title: "Analyze",
    desc: "View similarity scores, matching sections and their numbered sources.",
    delay: "0.3s",
  },
];

const PIPELINE = [
  { icon: "file", title: "Assignment", desc: "PDF · DOCX · TXT · PPTX" },
  { icon: "type", title: "Text Extraction", desc: "Content pulled from every page and slide" },
  { icon: "list", title: "Text Preprocessing", desc: "Normalised, cleaned and tokenised" },
  { icon: "hash", title: "N-Grams", desc: "Overlapping word sequences" },
  { icon: "scan", title: "Similarity Analysis", desc: "Jaccard index across documents" },
  { icon: "pen", title: "Matching Sections", desc: "Highlighted with numbered sources" },
  { icon: "percent", title: "Similarity Score", desc: "0–100% · evidence-backed", last: true },
];

export function HomePage() {
  const { token, openAuthModal, refreshUser } = useAuth();
  const { showCustomAlert } = useNotification();
  const navigate = useNavigate();
  const location = useLocation();
  const [activeSection, setActiveSection] = useState("home");
  const [dashIn, setDashIn] = useState(false);
  const dashRef = useRef(null);
  const pageRef = useRef(null);

  // Scroll to hash if arriving from another route
  useEffect(() => {
    if (location.hash) {
      const id = location.hash.replace("#", "");
      const el = document.getElementById(id);
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: "smooth" }), 80);
      }
    }
  }, [location.hash]);

  // Scroll spy & reveal observers
  useEffect(() => {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            setActiveSection(en.target.id);
          }
        });
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );

    ["home", "features", "how", "teachers", "students", "about"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) spy.observe(el);
    });

    const revealEls = pageRef.current?.querySelectorAll(".reveal") || [];
    const revealObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("in");
            revealObs.unobserve(en.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    revealEls.forEach((el) => revealObs.observe(el));

    const dashObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            setDashIn(true);
            dashObs.disconnect();
          }
        });
      },
      { threshold: 0.25 }
    );
    if (dashRef.current) dashObs.observe(dashRef.current);

    return () => {
      spy.disconnect();
      revealObs.disconnect();
      dashObs.disconnect();
    };
  }, []);

  const handleCheckAssignment = async () => {
    if (!token) {
      openAuthModal("login");
      return;
    }

    const profile = await refreshUser({ silent: false });
    if (!profile) {
      openAuthModal("login");
      return;
    }
    navigate("/check");
  };

  const handleGetStarted = async () => {
    if (token) {
      const profile = await refreshUser({ silent: true });
      if (profile) {
        navigate("/check");
        return;
      }
    }
    openAuthModal("signup");
  };

  return (
    <div className="home-page" ref={pageRef}>
      <Navbar variant="home" activeSection={activeSection} />

      <main>
        {/* HERO */}
        <section className="hero" id="home">
          <div className="hero-shape s1" />
          <div className="hero-shape s2" />
          <div className="container hero-grid">
            <div className="hero-copy">
              <span className="hero-eyebrow">
                <i className="pulse-dot" />
                AI-Powered Plagiarism Intelligence
              </span>
              <h1>
                Detect Similarity.
                <br />
                Evaluate <span className="accent">Smarter.</span>
                <br />
                <span className="strike">Not Harder.</span>
              </h1>
              <p className="hero-desc">
                The <strong>most transparent plagiarism checker</strong> built for classrooms.
                Compare student submissions, match against teacher references, and see{" "}
                <strong>exactly what matched</strong> — backed by evidence, not black boxes.
              </p>
              <div className="hero-cta">
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={handleCheckAssignment}
                >
                  Check an Assignment
                  <Icon name="arrowR" className="ic arrow" />
                </button>
                <a href="#how" className="btn btn-ghost btn-lg">
                  <Icon name="play" filled />
                  See How It Works
                </a>
              </div>
              <div className="hero-formats">
                <span>Works with</span>
                <span className="fmt">PDF</span>
                <span className="fmt">DOCX</span>
                <span className="fmt">TXT</span>
                <span className="fmt">PPTX</span>
              </div>
              <div className="hero-stats">
                <div className="hero-stat">
                  <b>99.2%</b>
                  <span>Detection Accuracy</span>
                </div>
                <div className="hero-stat">
                  <b>4+</b>
                  <span>File Formats</span>
                </div>
                <div className="hero-stat">
                  <b>&lt;30s</b>
                  <span>Average Scan</span>
                </div>
              </div>
            </div>

            <HeroStage />
          </div>
        </section>

        {/* TRUST STRIP */}
        <section className="trust">
          <div className="container trust-inner">
            <span className="trust-label">Trusted Approach</span>
            <span className="trust-item">
              <Icon name="shield" />
              Evidence-backed scores
            </span>
            <span className="trust-item">
              <Icon name="eye" />
              Transparent results
            </span>
            <span className="trust-item">
              <Icon name="users" />
              Built for classrooms
            </span>
            <span className="trust-item">
              <Icon name="sparkle" />
              No black boxes
            </span>
          </div>
        </section>

        {/* FEATURES */}
        <section className="section" id="features">
          <div className="container">
            <div className="sec-head reveal">
              <span className="overline">Features</span>
              <h2>Everything You Need to Analyze Assignments</h2>
              <p>
                From upload to evidence-backed similarity scores — AssignCheck covers the full
                review workflow.
              </p>
            </div>
            <div className="features-grid">
              {FEATURES.map((f) => (
                <div className="fcard reveal" key={f.title} style={{ transitionDelay: f.delay }}>
                  <div className="ftile">
                    <Icon name={f.icon} />
                  </div>
                  <h3>{f.title}</h3>
                  <p>{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="section section-alt" id="how">
          <div className="container">
            <div className="sec-head reveal">
              <span className="overline">How It Works</span>
              <h2>Four Steps to a Clear Report</h2>
              <p>
                From a raw file to an evidence-backed similarity report — straightforward every time.
              </p>
            </div>
            <div className="steps">
              {STEPS.map((s) => (
                <div className="step reveal" key={s.num} style={{ transitionDelay: s.delay }}>
                  <div className="num">{s.num}</div>
                  <h4>
                    <Icon name={s.icon} />
                    {s.title}
                  </h4>
                  <p>{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ALGORITHM PREVIEW */}
        <section className="section" id="algorithm">
          <div className="container algo-grid">
            <div className="algo-copy reveal">
              <span className="overline">Under the Hood</span>
              <h2>A Simple, Explainable Pipeline</h2>
              <p>
                AssignCheck breaks every submission into small, comparable pieces of text and
                measures how much they overlap. No black boxes — every score traces back to exact
                phrases.
              </p>
              <div className="concept">
                <h4>
                  <Icon name="hash" />
                  N-Grams
                </h4>
                <p>
                  Text is split into overlapping word sequences — for example{" "}
                  <code>energy from the sun</code> and <code>from the sun drives</code>. When two
                  documents share many n-grams, they reuse the same phrases.
                </p>
              </div>
              <div className="concept">
                <h4>
                  <Icon name="percent" />
                  Jaccard Similarity
                </h4>
                <p>
                  The shared n-grams between two documents, divided by their total unique n-grams.
                  The result becomes a similarity score between 0% and 100%.
                </p>
              </div>
            </div>

            <div className="pipe-card reveal" style={{ transitionDelay: "0.12s" }}>
              <h5>Analysis Pipeline</h5>
              <div className="pipe">
                {PIPELINE.map((node) => (
                  <div className={`pnode${node.last ? " last" : ""}`} key={node.title}>
                    <span className="pcirc">
                      <Icon name={node.icon} />
                    </span>
                    <div>
                      <b>{node.title}</b>
                      <span>{node.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* REPORT PREVIEW */}
        <section className="section section-alt" id="report">
          <div className="container">
            <div className="sec-head left reveal">
              <span className="overline">Report Preview</span>
              <h2>See Exactly What Matches</h2>
              <p>
                Every similarity score is backed by evidence — highlighted passages, numbered
                sources and match counts inside one clean, readable report.
              </p>
            </div>
            <ReportPreview />
          </div>
        </section>

        {/* TEACHERS SECTION */}
        <section className="section" id="teachers">
          <div className="container">
            <div className="sec-head reveal">
              <span className="overline">For Teachers</span>
              <h2>Every Student, Checked Against Your Answer</h2>
              <p>
                Upload your class submissions and your reference answer. Each student&apos;s paper
                is instantly compared against your model answer — so you see who understood the
                material and who may need a closer look.
              </p>
            </div>

            <div className="teacher-split reveal">
              <TeacherStage />

              <div className="teacher-info">
                <h3 className="subheading">
                  Your answer key, <em>instantly checked</em> against every student.
                </h3>
                <p>
                  Drop an entire class folder and your reference answer. AssignCheck compares{" "}
                  <strong>each student&apos;s submission against your model answer</strong> —
                  flagging papers that match closely and highlighting those that miss key concepts.
                </p>
                <div className="teacher-features">
                  <div className="teacher-feat">
                    <span className="tf-icon">
                      <Icon name="folder" />
                    </span>
                    <div className="tf-text">
                      <span>Bulk upload</span>
                      <span>Drop an entire class folder at once</span>
                    </div>
                  </div>
                  <div className="teacher-feat">
                    <span className="tf-icon">
                      <Icon name="target" />
                    </span>
                    <div className="tf-text">
                      <span>Every paper vs. your answer</span>
                      <span>See how each student performed</span>
                    </div>
                  </div>
                  <div className="teacher-feat">
                    <span className="tf-icon">
                      <Icon name="trending" />
                    </span>
                    <div className="tf-text">
                      <span>Auto-flag low matches</span>
                      <span>Focus review where it matters most</span>
                    </div>
                  </div>
                  <div className="teacher-feat">
                    <span className="tf-icon">
                      <Icon name="check" />
                    </span>
                    <div className="tf-text">
                      <span>Reference Match score</span>
                      <span>Clear % match to your model answer</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Dashboard Table */}
            <div className={`dash reveal${dashIn ? " in" : ""}`} ref={dashRef}>
              <div className="dash-head">
                <div>
                  <h4>Environmental Science — Week 6 Essay</h4>
                  <span className="sub">24 submissions · compared against your reference answer</span>
                </div>
                <span className="dash-chip">
                  <i />
                  Class View
                </span>
              </div>
              <div className="tbl-scroll">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Reference Match</th>
                      <th>Class Similarity</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>
                        <span className="student-cell">
                          <span className="avatar av1">SA</span>Student A
                        </span>
                      </td>
                      <td>
                        <div className="cellbar">
                          <b>91%</b>
                          <span className="bar">
                            <i style={{ "--w": "91%" }} />
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="cellbar">
                          <b>34%</b>
                          <span className="bar">
                            <i style={{ "--w": "34%" }} />
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="badge-st normal">
                          <Icon name="check" />
                          Strong
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <span className="student-cell">
                          <span className="avatar av2">SB</span>Student B
                        </span>
                      </td>
                      <td>
                        <div className="cellbar">
                          <b>79%</b>
                          <span className="bar">
                            <i style={{ "--w": "79%" }} />
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="cellbar">
                          <b>82%</b>
                          <span className="bar">
                            <i className="warn" style={{ "--w": "82%" }} />
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="badge-st review">
                          <Icon name="alert" />
                          Review
                        </span>
                      </td>
                    </tr>
                    <tr>
                      <td>
                        <span className="student-cell">
                          <span className="avatar av3">SC</span>Student C
                        </span>
                      </td>
                      <td>
                        <div className="cellbar">
                          <b>42%</b>
                          <span className="bar">
                            <i className="warn" style={{ "--w": "42%" }} />
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="cellbar">
                          <b>22%</b>
                          <span className="bar">
                            <i style={{ "--w": "22%" }} />
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className="badge-st review">
                          <Icon name="alert" />
                          Review
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="dash-note">
                <Icon name="info" />
                &ldquo;Review&rdquo; means a submission shows low reference match or high similarity
                with classmates — it deserves a closer look, not an automatic verdict. Teachers make
                the final call.
              </p>
            </div>
          </div>
        </section>

        {/* STUDENTS SECTION */}
        <section className="section section-tint" id="students">
          <div className="container">
            <div className="sec-head reveal">
              <span className="overline">For Students</span>
              <h2>Check Your Work Before You Submit</h2>
              <p>
                Compare your assignment against a classmate&apos;s paper or any other source. Fix
                accidental overlaps before the deadline — not after.
              </p>
            </div>

            <div className="student-split reveal">
              <div className="student-info">
                <h3 className="subheading">
                  Two papers. <em>One comparison.</em>
                </h3>
                <p>
                  Upload your assignment and a second paper to compare against. AssignCheck shows
                  you <strong>exactly which sentences overlap</strong> and how much text is shared —
                  so you know what to rewrite in your own words.
                </p>

                <div className="student-flow">
                  <div className="fstep">
                    <i>1</i>
                    <span>Upload Yours</span>
                  </div>
                  <div className="fstep">
                    <i>2</i>
                    <span>Upload Other</span>
                  </div>
                  <div className="fstep">
                    <i>3</i>
                    <span>Compare</span>
                  </div>
                  <div className="fstep">
                    <i>4</i>
                    <span>Rewrite Overlaps</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={handleCheckAssignment}
                >
                  Try Assignment Analysis
                  <Icon name="arrowR" className="ic arrow" />
                </button>

                <div className="student-warning">
                  <Icon name="alert" />
                  <span>
                    High similarity? It&apos;s usually easy to fix — rewrite matching sentences in
                    your own voice.
                  </span>
                </div>
              </div>

              <StudentStage />
            </div>
          </div>
        </section>

        {/* ABOUT */}
        <section className="section" id="about">
          <div className="container">
            <div className="sec-head reveal">
              <span className="overline">About AssignCheck</span>
              <h2>Built to Support Fair, Transparent Review</h2>
              <p>
                AssignCheck is a similarity and reference evaluation system for classrooms. It shows
                where submissions overlap and what every score is based on — so students improve
                and teachers review faster.
              </p>
            </div>
            <div className="about-grid">
              <div className="acard reveal">
                <div className="ftile" style={{ background: "var(--primary-soft)", color: "var(--primary)" }}>
                  <Icon name="shield" style={{ width: 24, height: 24 }} />
                </div>
                <h3>Human Judgment First</h3>
                <p>
                  AssignCheck surfaces similarity — it never labels a student. Every result is
                  evidence for a person to review and interpret in context.
                </p>
              </div>
              <div className="acard reveal" style={{ transitionDelay: "0.1s" }}>
                <div className="ftile" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                  <Icon name="eye" style={{ width: 24, height: 24 }} />
                </div>
                <h3>Transparent by Design</h3>
                <p>
                  Each score traces back to highlighted passages, n-gram overlaps and named sources.
                  Nothing is hidden behind a single number.
                </p>
              </div>
              <div className="acard reveal" style={{ transitionDelay: "0.2s" }}>
                <div className="ftile" style={{ background: "var(--s1-soft)", color: "var(--s1)" }}>
                  <Icon name="book" style={{ width: 24, height: 24 }} />
                </div>
                <h3>Built for Classrooms</h3>
                <p>
                  Designed around real submission workflows — for students checking their drafts and
                  teachers reviewing a whole class at once.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="section" style={{ paddingBottom: 100 }}>
          <div className="container">
            <div className="cta-card reveal">
              <span className="cta-eyebrow">Get Started with AssignCheck</span>
              <h2>Make Assignment Evaluation Clearer and Smarter.</h2>
              <p>
                Compare submissions, identify matching content, and understand every similarity score
                — backed by transparent, explainable technology.
              </p>
              <div className="cta-btns">
                <button type="button" className="btn btn-white btn-lg" onClick={handleGetStarted}>
                  Get Started
                  <Icon name="arrowR" className="ic arrow" />
                </button>
                <a href="#features" className="btn btn-ghost-light btn-lg">
                  Explore Features
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
