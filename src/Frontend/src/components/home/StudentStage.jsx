import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icons";

const SCORES = [73, 68, 81, 54, 47, 62];
const LINES_A = [88, 72, 90, 65, 78, 55];
const LINES_B = [82, 68, 88, 72, 60, 76];
const MATCH_INDICES = [1, 3, 4];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function StudentStage() {
  const wrapRef = useRef(null);
  const visibleRef = useRef(false);

  const [phase, setPhase] = useState("");
  const [highlightedLines, setHighlightedLines] = useState(LINES_A.map(() => false));
  const [score, setScore] = useState(73);
  const [scoreVisible, setScoreVisible] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let scoreIdx = 0;
    const timeouts = new Set();

    const addTimeout = (fn, ms) => {
      const id = setTimeout(() => {
        timeouts.delete(id);
        if (!cancelled) fn();
      }, ms);
      timeouts.add(id);
    };

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          visibleRef.current = en.isIntersecting;
        });
      },
      { threshold: 0.2 }
    );
    if (wrapRef.current) io.observe(wrapRef.current);

    async function runCycle() {
      while (!cancelled) {
        if (!visibleRef.current) {
          await wait(500);
          continue;
        }

        setPhase("");
        setHighlightedLines(LINES_A.map(() => false));
        setScoreVisible(false);

        await wait(1200);
        if (cancelled) break;

        setPhase("p-comparing");
        await wait(2400);
        if (cancelled) break;

        MATCH_INDICES.forEach((idx, i) => {
          addTimeout(() => {
            setHighlightedLines((prev) => {
              const next = [...prev];
              next[idx] = true;
              return next;
            });
          }, i * 280);
        });

        await wait(1200);
        if (cancelled) break;

        setPhase("p-comparing p-result");
        setScore(SCORES[scoreIdx % SCORES.length]);
        scoreIdx++;
        setScoreVisible(true);

        await wait(3800);
      }
    }

    runCycle();

    return () => {
      cancelled = true;
      timeouts.forEach(clearTimeout);
      io.disconnect();
    };
  }, []);

  return (
    <div className="student-stage-wrap" ref={wrapRef}>
      <div className={`student-stage ${phase}`.trim()}>
        <svg className="s-connection" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <line vectorEffect="non-scaling-stroke" x1="42" y1="40" x2="48" y2="48" />
          <line vectorEffect="non-scaling-stroke" x1="58" y1="40" x2="52" y2="48" />
        </svg>

        <div className="s-doc s-doc-a">
          <div className="s-doc-head">
            <div className="s-avatar">SA</div>
            <span className="s-name">Your Assignment</span>
            <span className="s-fmt">PDF</span>
          </div>
          <div className="s-lines">
            {LINES_A.map((w, idx) => (
              <div
                key={idx}
                className={`s-line${highlightedLines[idx] ? " highlighted" : ""}`}
                style={{ width: `${w}%` }}
              />
            ))}
          </div>
        </div>

        <div className="s-compare-engine">
          <div className="sce-icon">
            <Icon name="scan" />
          </div>
          <b>Comparing</b>
          <div className="sce-label">Shared text</div>
          <div
            className="sce-score"
            style={{
              opacity: scoreVisible ? 1 : 0,
              transform: scoreVisible ? "scale(1)" : "scale(0.5)",
            }}
          >
            {score}
            <small>%</small>
          </div>
        </div>

        <div className="s-doc s-doc-b">
          <div className="s-doc-head">
            <div className="s-avatar">SB</div>
            <span className="s-name">Classmate&apos;s Paper</span>
            <span className="s-fmt">DOCX</span>
          </div>
          <div className="s-lines">
            {LINES_B.map((w, idx) => (
              <div
                key={idx}
                className={`s-line${highlightedLines[idx] ? " highlighted" : ""}`}
                style={{ width: `${w}%` }}
              />
            ))}
          </div>
        </div>
      </div>
      <div className="student-legend">
        <span>
          <i />
          Shared lines between both papers
        </span>
      </div>
    </div>
  );
}
