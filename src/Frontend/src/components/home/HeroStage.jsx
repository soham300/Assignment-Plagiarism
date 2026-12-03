import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icons";

const RESULT_ROWS = [
  { label: "A ↔ B", to: 78, color: "var(--s1)" },
  { label: "A ↔ C", to: 43, color: "var(--s2)" },
  { label: "A ↔ Ref", to: 86, color: "var(--s3)" },
];

const PULSE_COLORS = ["#4f46e5", "#2563eb", "#d97706", "#059669"];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function HeroStage() {
  const wrapRef = useRef(null);
  const stageRef = useRef(null);
  const engineRef = useRef(null);
  const docRefs = useRef([]);
  const linkRefs = useRef([]);
  const visibleRef = useRef(true);

  const [phaseClass, setPhaseClass] = useState("");
  const [poppedDocs, setPoppedDocs] = useState([false, false, false, false]);
  const [matchesFound, setMatchesFound] = useState(false);
  const [engineMode, setEngineMode] = useState("idle"); // idle | busy | done
  const [statusText, setStatusText] = useState("Ready");
  const [progress, setProgress] = useState(0);
  const [showRows, setShowRows] = useState([false, false, false]);
  const [rowValues, setRowValues] = useState([0, 0, 0]);

  useEffect(() => {
    const wrapEl = wrapRef.current;
    if (!wrapEl) return;

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          visibleRef.current = en.isIntersecting;
        });
      },
      { threshold: 0.05 }
    );
    io.observe(wrapEl);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timeouts = new Set();
    const intervals = new Set();
    let pulseIndex = 0;

    const addTimeout = (fn, ms) => {
      const id = setTimeout(() => {
        timeouts.delete(id);
        if (!cancelled) fn();
      }, ms);
      timeouts.add(id);
      return id;
    };

    const centerPx = (el) => {
      const stage = stageRef.current;
      if (!stage || !el) return { x: 0, y: 0 };
      const s = stage.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return {
        x: r.left + r.width / 2 - s.left,
        y: r.top + r.height / 2 - s.top,
      };
    };

    const updateLinks = () => {
      const stage = stageRef.current;
      const engine = engineRef.current;
      if (!stage || !engine) return;
      const s = stage.getBoundingClientRect();
      if (!s.width || !s.height) return;
      const e = centerPx(engine);

      docRefs.current.forEach((doc, i) => {
        const line = linkRefs.current[i];
        if (!doc || !line) return;
        const p = centerPx(doc);
        line.setAttribute("x1", (p.x / s.width) * 100);
        line.setAttribute("y1", (p.y / s.height) * 100);
        line.setAttribute("x2", (e.x / s.width) * 100);
        line.setAttribute("y2", (e.y / s.height) * 100);
      });
    };

    const firePulse = (i) => {
      if (!visibleRef.current || !stageRef.current) return;
      const doc = docRefs.current[i];
      const engine = engineRef.current;
      if (!doc || !engine) return;
      const from = centerPx(doc);
      const to = centerPx(engine);
      const dot = document.createElement("span");
      dot.className = "pulse";
      dot.style.background = PULSE_COLORS[i];
      stageRef.current.appendChild(dot);
      const anim = dot.animate(
        [
          { transform: `translate(${from.x}px, ${from.y}px) scale(1)`, opacity: 1 },
          { transform: `translate(${to.x}px, ${to.y}px) scale(0.5)`, opacity: 0.9 },
        ],
        { duration: 800, easing: "cubic-bezier(.45,0,.2,1)" }
      );
      anim.onfinish = () => dot.remove();
    };

    const animateRowValue = (idx, to) => {
      const t0 = performance.now();
      const duration = 750;
      const tick = (t) => {
        if (cancelled) return;
        const p = Math.min(1, (t - t0) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        const val = Math.round(to * eased);
        setRowValues((prev) => {
          const next = [...prev];
          next[idx] = val;
          return next;
        });
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    const onResize = () => setTimeout(updateLinks, 150);
    window.addEventListener("resize", onResize);
    updateLinks();

    async function loop() {
      while (!cancelled) {
        if (!visibleRef.current) {
          await wait(500);
          continue;
        }

        // Reset
        setPhaseClass("");
        setMatchesFound(false);
        setShowRows([false, false, false]);
        setRowValues([0, 0, 0]);
        setEngineMode("idle");
        setStatusText("Ready");
        setProgress(0);
        updateLinks();

        await wait(600);
        if (cancelled) break;

        // Upload
        setPhaseClass("p-upload");
        [0, 1, 2, 3].forEach((i) => {
          addTimeout(() => {
            setPoppedDocs((prev) => {
              const next = [...prev];
              next[i] = true;
              return next;
            });
            addTimeout(() => {
              setPoppedDocs((prev) => {
                const next = [...prev];
                next[i] = false;
                return next;
              });
            }, 600);
          }, i * 140);
        });
        setEngineMode("busy");
        setStatusText("Extracting text…");
        setProgress(18);
        await wait(1200);
        if (cancelled) break;

        // Compare
        setPhaseClass("p-upload p-compare");
        setStatusText("Comparing n-grams…");
        setProgress(56);
        const pulseTimer = setInterval(() => {
          firePulse(pulseIndex % 4);
          pulseIndex++;
        }, 260);
        intervals.add(pulseTimer);
        await wait(2000);
        clearInterval(pulseTimer);
        intervals.delete(pulseTimer);
        if (cancelled) break;

        // Match
        setPhaseClass("p-upload p-compare p-match");
        setStatusText("Detecting matches…");
        setProgress(82);
        addTimeout(() => setMatchesFound(true), 180);
        await wait(1100);
        if (cancelled) break;

        // Result
        setPhaseClass("p-upload p-compare p-match p-result");
        setEngineMode("done");
        setStatusText("Analysis complete");
        setProgress(100);
        RESULT_ROWS.forEach((row, i) => {
          addTimeout(() => {
            setShowRows((prev) => {
              const next = [...prev];
              next[i] = true;
              return next;
            });
            animateRowValue(i, row.to);
          }, 160 + i * 260);
        });

        await wait(3600);
        if (cancelled) break;

        setPhaseClass("p-upload p-compare p-match p-result p-reset");
        await wait(800);
      }
    }

    loop();

    return () => {
      cancelled = true;
      window.removeEventListener("resize", onResize);
      timeouts.forEach(clearTimeout);
      intervals.forEach(clearInterval);
    };
  }, []);

  const lineFoundClass = matchesFound ? " found" : "";

  return (
    <div className="hero-visual">
      <div className="stage-wrap" ref={wrapRef}>
        <div className={`stage ${phaseClass}`.trim()} ref={stageRef}>
          <svg className="links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <line ref={(el) => (linkRefs.current[0] = el)} className="link" vectorEffect="non-scaling-stroke" stroke="#8f97e0" />
            <line ref={(el) => (linkRefs.current[1] = el)} className="link" vectorEffect="non-scaling-stroke" stroke="#2563eb" />
            <line ref={(el) => (linkRefs.current[2] = el)} className="link" vectorEffect="non-scaling-stroke" stroke="#d97706" />
            <line ref={(el) => (linkRefs.current[3] = el)} className="link" vectorEffect="non-scaling-stroke" stroke="#059669" />
          </svg>

          {/* Student A */}
          <div ref={(el) => (docRefs.current[0] = el)} className={`doc doc-a${poppedDocs[0] ? " pop" : ""}`}>
            <div className="doc-inner">
              <div className="doc-head">
                <Icon name="file" />
                <span className="doc-name">Student A</span>
                <span className="doc-fmt">PDF</span>
              </div>
              <div className="doc-body">
                <i className="scan" />
                <span className="mline" style={{ width: "88%" }} />
                <span className={`mline match m1${lineFoundClass}`} style={{ width: "70%" }}>
                  <i className="tag">1</i>
                </span>
                <span className="mline" style={{ width: "80%" }} />
                <span className={`mline match m2${lineFoundClass}`} style={{ width: "62%" }}>
                  <i className="tag">2</i>
                </span>
                <span className={`mline match m3${lineFoundClass}`} style={{ width: "74%" }}>
                  <i className="tag">3</i>
                </span>
                <span className="mline" style={{ width: "90%" }} />
                <span className="mline" style={{ width: "46%" }} />
              </div>
            </div>
          </div>

          {/* Student B */}
          <div ref={(el) => (docRefs.current[1] = el)} className={`doc doc-b${poppedDocs[1] ? " pop" : ""}`}>
            <div className="doc-inner">
              <div className="doc-head">
                <Icon name="file" />
                <span className="doc-name">Student B</span>
                <span className="doc-fmt">DOCX</span>
              </div>
              <div className="doc-body">
                <i className="scan" />
                <span className="mline" style={{ width: "86%" }} />
                <span className={`mline match m1${lineFoundClass}`} style={{ width: "68%" }}>
                  <i className="tag">1</i>
                </span>
                <span className="mline" style={{ width: "78%" }} />
                <span className={`mline match m1${lineFoundClass}`} style={{ width: "57%" }}>
                  <i className="tag">1</i>
                </span>
                <span className="mline" style={{ width: "84%" }} />
                <span className="mline" style={{ width: "42%" }} />
              </div>
            </div>
          </div>

          {/* Student C */}
          <div ref={(el) => (docRefs.current[2] = el)} className={`doc doc-c${poppedDocs[2] ? " pop" : ""}`}>
            <div className="doc-inner">
              <div className="doc-head">
                <Icon name="file" />
                <span className="doc-name">Student C</span>
                <span className="doc-fmt">PPTX</span>
              </div>
              <div className="doc-body">
                <i className="scan" />
                <span className="mline" style={{ width: "90%" }} />
                <span className={`mline match m2${lineFoundClass}`} style={{ width: "72%" }}>
                  <i className="tag">2</i>
                </span>
                <span className="mline" style={{ width: "82%" }} />
                <span className="mline" style={{ width: "60%" }} />
                <span className="mline" style={{ width: "76%" }} />
                <span className="mline" style={{ width: "48%" }} />
              </div>
            </div>
          </div>

          {/* Teacher Ref */}
          <div ref={(el) => (docRefs.current[3] = el)} className={`doc doc-ref${poppedDocs[3] ? " pop" : ""}`}>
            <div className="doc-inner">
              <div className="doc-head">
                <Icon name="file" />
                <span className="doc-name">Teacher Ref</span>
                <span className="doc-fmt">PDF</span>
              </div>
              <div className="doc-body">
                <i className="scan" />
                <span className="mline" style={{ width: "88%" }} />
                <span className={`mline match m3${lineFoundClass}`} style={{ width: "70%" }}>
                  <i className="tag">3</i>
                </span>
                <span className="mline" style={{ width: "80%" }} />
                <span className={`mline match m3${lineFoundClass}`} style={{ width: "60%" }}>
                  <i className="tag">3</i>
                </span>
                <span className="mline" style={{ width: "84%" }} />
                <span className="mline" style={{ width: "54%" }} />
              </div>
            </div>
          </div>

          {/* Center Engine */}
          <div className={`engine${engineMode !== "idle" ? ` ${engineMode}` : ""}`} ref={engineRef}>
            <div className="engine-head">
              <span className="engine-ic">
                <Icon name="scan" />
              </span>
              <div>
                <b>Similarity Engine</b>
                <span className="engine-status">
                  <i className="sdot" />
                  <span className="engine-status-text">{statusText}</span>
                </span>
              </div>
            </div>
            <div className="engine-progress">
              <i style={{ width: `${progress}%` }} />
            </div>
            <div className="rlist">
              {RESULT_ROWS.map((row, idx) => (
                <div
                  key={row.label}
                  className={`rrow${showRows[idx] ? " show" : ""}`}
                  style={{ "--c": row.color }}
                >
                  <span className="rlab">
                    <i className="rdot" />
                    {row.label}
                  </span>
                  <b className="rval">{rowValues[idx]}%</b>
                  <span className="rbar">
                    <i style={{ width: showRows[idx] ? `${row.to}%` : "0%" }} />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="stage-legend">
          <span className="lg l1">
            <i>1</i>Student B
          </span>
          <span className="lg l2">
            <i>2</i>Student C
          </span>
          <span className="lg l3">
            <i>3</i>Teacher Ref
          </span>
          <span className="loopnote">
            <Icon name="refresh" />
            Auto-looping demo
          </span>
        </div>
      </div>
    </div>
  );
}
