import { useEffect, useRef, useState } from "react";

const SOURCES = [
  { id: 1, name: "Student Assignment B", meta: "2 sections" },
  { id: 2, name: "Student Assignment C", meta: "1 section" },
  { id: 3, name: "Teacher Reference", meta: "2 sections" },
];

export function ReportPreview() {
  const [activeSrc, setActiveSrc] = useState(null);
  const [inView, setInView] = useState(false);
  const [overallPct, setOverallPct] = useState(0);
  const [matchingSections, setMatchingSections] = useState(0);
  const [refMatchPct, setRefMatchPct] = useState(0);
  const cardRef = useRef(null);

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            setInView(true);
            io.disconnect();
          }
        });
      },
      { threshold: 0.25 }
    );
    io.observe(card);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!inView) return;
    const duration = 900;
    const t0 = performance.now();
    let rafId;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setOverallPct(Math.round(78 * eased));
      setMatchingSections(Math.round(12 * eased));
      setRefMatchPct(Math.round(86 * eased));
      if (p < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView]);

  const filterClass = activeSrc ? ` f${activeSrc}` : "";

  return (
    <div ref={cardRef} className={`report-preview-card reveal${inView ? " in" : ""}`}>
      <div className="report-bar">
        <span className="dots">
          <i />
          <i />
          <i />
        </span>
        <span className="rfile">student_a_environmental_science.pdf</span>
        <span className="rbadge">78% Similar</span>
      </div>
      <div className="report-body">
        <article className={`doc-panel${filterClass}`}>
          <h4>The Water Cycle</h4>
          <span className="doc-sub">Essay · Page 1 of 4 · Excerpt</span>
          <p>
            The water cycle describes the continuous movement of water on, above and below the
            surface of the Earth.{" "}
            <span className="hl h1" data-tip="Matches Student Assignment B">
              Energy from the sun drives evaporation, converting liquid water into water vapour
              <sup>1</sup>
            </span>{" "}
            that rises slowly into the atmosphere.
          </p>
          <p>
            <span className="hl h2" data-tip="Matches Student Assignment C">
              As water vapour rises it cools and condenses around tiny particles, gradually forming
              clouds<sup>2</sup>
            </span>
            .{" "}
            <span className="hl h3" data-tip="Matches Teacher Reference">
              Precipitation returns water to the surface as rain, snow, sleet or hail<sup>3</sup>
            </span>
            , completing the main stages of the cycle.
          </p>
          <p>
            <span className="hl h1" data-tip="Matches Student Assignment B">
              Runoff gathers in rivers, lakes and oceans, where the cycle quietly begins again
              <sup>1</sup>
            </span>
            .{" "}
            <span className="hl h3" data-tip="Matches Teacher Reference">
              In this way the planet maintains a natural balance of water between land, atmosphere
              and ocean<sup>3</sup>
            </span>{" "}
            — a process every ecosystem depends on.
          </p>
          <p className="doc-note">
            Highlighted passages indicate similar content found in other sources. Hover a highlight
            to identify its source, or select a source on the right to isolate it.
          </p>
        </article>

        <aside className="report-side">
          <div className="report-side-block">
            <h5>Matched Sources</h5>
            <p className="hint">Select a source to isolate its highlights.</p>
            {SOURCES.map((src) => (
              <button
                key={src.id}
                type="button"
                className={`src-btn${activeSrc === src.id ? " on" : ""}`}
                data-src={src.id}
                onClick={() => setActiveSrc((prev) => (prev === src.id ? null : src.id))}
              >
                <i className="n">{src.id}</i>
                <span className="s-name">{src.name}</span>
                <span className="s-meta">{src.meta}</span>
              </button>
            ))}
          </div>

          <div className="report-side-block">
            <h5>Analysis Summary</h5>
            <div className="score-main">
              <div className="score-num">
                <b>{overallPct}%</b>
                <span>Overall Similarity</span>
              </div>
              <div className="score-bar">
                <i style={{ "--w": "78%" }} />
              </div>
            </div>
            <ul className="score-list">
              <li>
                <span>Matching Sections</span>
                <b>{matchingSections}</b>
              </li>
              <li>
                <span>Reference Match</span>
                <b>{refMatchPct}%</b>
              </li>
              <li>
                <span>Sources Compared</span>
                <b>3</b>
              </li>
            </ul>
            <p className="score-note">
              Scores describe textual similarity. They support human review — they don&apos;t prove
              misconduct on their own.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
