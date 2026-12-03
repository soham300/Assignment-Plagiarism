import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icons";

const TEACHER_DOCS = [
  { name: "Student A · PDF", match: 91, status: "good" },
  { name: "Student B · DOCX", match: 88, status: "good" },
  { name: "Student C · PPTX", match: 42, status: "warn" },
  { name: "Student D · PDF", match: 38, status: "warn" },
  { name: "Student E · DOCX", match: 85, status: "good" },
  { name: "Student F · TXT", match: 51, status: "warn" },
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function TeacherStage() {
  const wrapRef = useRef(null);
  const stageRef = useRef(null);
  const refCardRef = useRef(null);
  const docRefs = useRef([]);
  const lineRefs = useRef([]);
  const visibleRef = useRef(false);

  const [phase, setPhase] = useState("");
  const [matchedDocs, setMatchedDocs] = useState(TEACHER_DOCS.map(() => false));
  const [refCount, setRefCount] = useState("0");

  useEffect(() => {
    const updateTeacherLinks = () => {
      const stage = stageRef.current;
      const refCard = refCardRef.current;
      if (!stage || !refCard) return;
      const stageRect = stage.getBoundingClientRect();
      if (!stageRect.width || !stageRect.height) return;
      const refRect = refCard.getBoundingClientRect();
      const refCenter = {
        x: ((refRect.left + refRect.width / 2 - stageRect.left) / stageRect.width) * 100,
        y: ((refRect.top + refRect.height / 2 - stageRect.top) / stageRect.height) * 100,
      };

      docRefs.current.forEach((doc, i) => {
        const line = lineRefs.current[i];
        if (!doc || !line) return;
        const r = doc.getBoundingClientRect();
        const cx = ((r.left + r.width / 2 - stageRect.left) / stageRect.width) * 100;
        const cy = ((r.top + r.height - stageRect.top) / stageRect.height) * 100;
        line.setAttribute("x1", cx);
        line.setAttribute("y1", cy);
        line.setAttribute("x2", refCenter.x);
        line.setAttribute("y2", refCenter.y);
      });
    };

    const onResize = () => setTimeout(updateTeacherLinks, 150);
    window.addEventListener("resize", onResize);
    const initTimer = setTimeout(updateTeacherLinks, 200);

    let cancelled = false;
    const timeouts = new Set();

    const addTimeout = (fn, ms) => {
      const id = setTimeout(() => {
        timeouts.delete(id);
        if (!cancelled) fn();
      }, ms);
      timeouts.add(id);
    };

    async function runCycle() {
      while (!cancelled) {
        if (!visibleRef.current) {
          await wait(500);
          continue;
        }

        setPhase("");
        setMatchedDocs(TEACHER_DOCS.map(() => false));
        setRefCount("0");

        await wait(1200);
        if (cancelled) break;
        updateTeacherLinks();

        setPhase("p-comparing");
        await wait(2400);
        if (cancelled) break;

        setPhase("p-comparing p-done");
        let matchedCount = 0;
        TEACHER_DOCS.forEach((doc, i) => {
          addTimeout(() => {
            setMatchedDocs((prev) => {
              const next = [...prev];
              next[i] = true;
              return next;
            });
            if (doc.match >= 70) matchedCount++;
            setRefCount(`${matchedCount}/${TEACHER_DOCS.length}`);
          }, i * 180);
        });

        await wait(4200);
      }
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          visibleRef.current = en.isIntersecting;
        });
      },
      { threshold: 0.2 }
    );
    if (wrapRef.current) io.observe(wrapRef.current);

    runCycle();

    return () => {
      cancelled = true;
      clearTimeout(initTimer);
      timeouts.forEach(clearTimeout);
      window.removeEventListener("resize", onResize);
      io.disconnect();
    };
  }, []);

  return (
    <div className="teacher-stage-wrap" ref={wrapRef}>
      <div className={`teacher-stage ${phase}`.trim()} ref={stageRef}>
        <div className="scan-line" />

        <svg className="t-connections" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {TEACHER_DOCS.map((doc, i) => (
            <line
              key={doc.name}
              ref={(el) => (lineRefs.current[i] = el)}
              className={`t-line ${doc.status}`}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>

        <div className="t-grid">
          {TEACHER_DOCS.map((doc, i) => (
            <div
              key={doc.name}
              ref={(el) => (docRefs.current[i] = el)}
              className={`t-doc ${doc.status}${matchedDocs[i] ? " matched" : ""}`}
              style={{ "--match": matchedDocs[i] ? `${doc.match}%` : "0%" }}
            >
              <div className="t-badge">
                <i className="b-dot" />
                {doc.match}%
              </div>
              <div className="t-doc-head">
                <div className="t-icon">
                  <Icon name="file" />
                </div>
                <span className="t-name">{doc.name}</span>
              </div>
              <div className="t-lines">
                <div className="t-line" />
                <div className="t-line" />
                <div className="t-line" />
                <div className="t-line" />
              </div>
              <div className="t-bar">
                <i />
              </div>
            </div>
          ))}
        </div>

        <div className="teacher-ref-card" ref={refCardRef}>
          <div className="ref-icon">
            <Icon name="book" />
          </div>
          <div className="ref-text">
            <b>Teacher&apos;s Answer Key</b>
            <span>Reference · PDF · 24 students matched</span>
          </div>
          <div className="ref-count">
            <b>{refCount}</b>
            <span>MATCHED</span>
          </div>
        </div>
      </div>

      <div className="teacher-legend">
        <span>
          <i className="lg-good" />
          Good match with reference
        </span>
        <span>
          <i className="lg-warn" />
          Low match — review needed
        </span>
      </div>
    </div>
  );
}
