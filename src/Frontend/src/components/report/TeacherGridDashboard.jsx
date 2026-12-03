import { useMemo, useState } from "react";
import { Icon } from "../Icons";
import {
  computeTeacherBatchMetrics,
  countWords,
  DEFAULT_RISK_THRESHOLDS,
  getFileType,
  getRiskMeta,
  normalizeRiskThresholds,
} from "../../utils/formatters";
import {
  computeChunkScoresFromTexts,
  computePeerCrossMatrix,
  createChunksLinear,
} from "../../utils/plagiarism";

function getHeatTier(score, thresholds = DEFAULT_RISK_THRESHOLDS) {
  const { moderateMin, highMin } = normalizeRiskThresholds(thresholds);
  if (score >= highMin) return "heat-high";
  if (score >= moderateMin) return "heat-mid";
  if (score > 0) return "heat-low";
  return "heat-zero";
}

function normalizeRows(items, teacherText, thresholds) {
  const rankOrder = [...items]
    .map((item, idx) => ({ idx, score: Number(item.roundedscore ?? item.similarity ?? 0) }))
    .sort((a, b) => b.score - a.score);
  const rankMap = new Map();
  rankOrder.forEach((entry, rankIdx) => rankMap.set(entry.idx, rankIdx + 1));

  return items.map((item, idx) => {
    const score = Math.min(
      100,
      Math.max(0, Math.round(Number(item.roundedscore ?? item.similarity ?? 0)))
    );
    const matchesB = Array.isArray(item.filesecondmatches) ? item.filesecondmatches : [];
    const matchesA = Array.isArray(item.filefirstmatches) ? item.filefirstmatches : [];
    const allMatches = [...matchesB, ...matchesA];
    const longestMatch = allMatches.reduce((max, m) => Math.max(max, Number(m?.length || 0)), 0);
    const refText = item.textA || teacherText || "";
    const gramSize = Number(item.gramSize || 4);
    const overlapWords = Number(item.overlapWords || 0);
    const chunkScores =
      Array.isArray(item.chunkScores) && item.chunkScores.length > 0
        ? item.chunkScores
        : refText && item.textB
        ? computeChunkScoresFromTexts(refText, item.textB, gramSize, overlapWords)
        : [];
    const firstPhrase = matchesB[0]?.phrase || matchesA[0]?.phrase || "";
    const studentName = item.studentName || item.filenames?.[1] || `Student ${idx + 1}`;

    return {
      originalIndex: idx,
      rank: rankMap.get(idx) || idx + 1,
      studentName,
      fileType: getFileType(studentName).label,
      score,
      risk: getRiskMeta(score, thresholds),
      words: countWords(item.textB || ""),
      sharedGrams: Number(item.similarwords || 0),
      matchedPhrases: matchesB.length || matchesA.length || 0,
      longestMatch,
      chunkScores,
      verdict: item.verdict || "",
      remarks: item.remarks || "",
      topSnippet:
        firstPhrase.length > 110 ? `${firstPhrase.slice(0, 107).trim()}...` : firstPhrase,
    };
  });
}

function getVerdictBadgeClass(verdict = "") {
  const v = verdict.toLowerCase();
  if (v.includes("viva") || v.includes("flag")) return "v-flag";
  if (v.includes("clear")) return "v-clear";
  if (v.includes("review")) return "v-review";
  return "v-pending";
}

function StudentCardsGrid({ rows, thresholds, selectedIndex, activePeerPair, onSelectStudent }) {
  return (
    <div className="teacher-cards-grid">
      {rows.map((row) => {
        const isActive = !activePeerPair && row.originalIndex === selectedIndex;
        const deg = (row.score / 100) * 360;

        return (
          <article
            key={`${row.studentName}-${row.originalIndex}`}
            className={`student-grid-card ${row.risk.key}${isActive ? " active" : ""}`}
          >
            <div className="sgc-top">
              <div className="sgc-badges">
                <span className="sgc-rank">#{row.rank}</span>
                <span className="sgc-ext">{row.fileType}</span>
                {row.verdict && (
                  <span className={`verdict-pill ${getVerdictBadgeClass(row.verdict)}`}>
                    {row.verdict}
                  </span>
                )}
              </div>
              <span className={`risk-pill ${row.risk.key}`}>{row.risk.label}</span>
            </div>

            <h3 className="sgc-name" title={row.studentName}>
              {row.studentName}
            </h3>

            <div className="sgc-score-row">
              <div
                className="mini-ring"
                style={{
                  background: `conic-gradient(${row.risk.color} ${deg}deg, var(--ring-track) ${deg}deg)`,
                }}
              >
                <div className="mini-ring-inner">
                  <b>{row.score}%</b>
                </div>
              </div>

              <div className="sgc-stats">
                <div>
                  <span>Words</span>
                  <b>{row.words.toLocaleString()}</b>
                </div>
                <div>
                  <span>4-Grams</span>
                  <b>{row.sharedGrams}</b>
                </div>
                <div>
                  <span>Matches</span>
                  <b>{row.matchedPhrases}</b>
                </div>
                <div>
                  <span>Longest</span>
                  <b>{row.longestMatch}w</b>
                </div>
              </div>
            </div>

            {row.chunkScores.length > 0 && (
              <div className="sgc-heat-strip" title="Teacher Reference chunk similarity">
                <span className="sgc-strip-lbl">Ref Chunk Map</span>
                <div className="sgc-strip-bars">
                  {row.chunkScores.map((cs, cIdx) => (
                    <span
                      key={cIdx}
                      className={`strip-cell ${getHeatTier(cs, thresholds)}`}
                      title={`Ref Chunk ${cIdx + 1}: ${cs}% overlap`}
                    />
                  ))}
                </div>
              </div>
            )}

            <div className="sgc-snippet">
              {row.remarks ? (
                <>
                  <span className="sgc-snippet-lbl">Teacher Remark</span>
                  <p>{row.remarks}</p>
                </>
              ) : row.topSnippet ? (
                <>
                  <span className="sgc-snippet-lbl">Top Matched Excerpt</span>
                  <p>&ldquo;{row.topSnippet}&rdquo;</p>
                </>
              ) : (
                <p className="sgc-clean-note">No significant multi-word overlap flagged.</p>
              )}
            </div>

            <button
              type="button"
              className={`btn btn-sm sgc-btn ${isActive ? "btn-primary" : "btn-ghost"}`}
              onClick={() => onSelectStudent(row.originalIndex, true)}
            >
              {isActive ? "Inspecting Side-by-Side" : "Inspect Diff"}
              <Icon name="arrowR" className="ic arrow" />
            </button>
          </article>
        );
      })}
    </div>
  );
}

function StudentTableView({ rows, selectedIndex, activePeerPair, onSelectStudent }) {
  return (
    <div className="grid-table-wrap">
      <table className="grid-table">
        <thead>
          <tr>
            <th>Rank</th>
            <th>Student Submission</th>
            <th>Words</th>
            <th>Similarity</th>
            <th>Risk</th>
            <th>4-Grams</th>
            <th>Phrases</th>
            <th>Verdict</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const isActive = !activePeerPair && row.originalIndex === selectedIndex;
            return (
              <tr
                key={`${row.studentName}-${row.originalIndex}`}
                className={isActive ? "active-row" : ""}
              >
                <td>
                  <strong className="mono">#{row.rank}</strong>
                </td>
                <td>
                  <div className="tbl-file-cell">
                    <span className="sgc-ext">{row.fileType}</span>
                    <span className="tbl-fname" title={row.studentName}>
                      {row.studentName}
                    </span>
                  </div>
                </td>
                <td className="mono">{row.words.toLocaleString()}</td>
                <td>
                  <div className="tbl-score-bar">
                    <div className="tbl-bar-track">
                      <div
                        className={`tbl-bar-fill ${row.risk.key}`}
                        style={{ width: `${row.score}%` }}
                      />
                    </div>
                    <strong className="mono">{row.score}%</strong>
                  </div>
                </td>
                <td>
                  <span className={`risk-pill ${row.risk.key}`}>{row.risk.label}</span>
                </td>
                <td className="mono">{row.sharedGrams}</td>
                <td className="mono">{row.matchedPhrases}</td>
                <td>
                  {row.verdict ? (
                    <span className={`verdict-pill ${getVerdictBadgeClass(row.verdict)}`}>
                      {row.verdict}
                    </span>
                  ) : (
                    <span className="verdict-pill v-pending">Pending</span>
                  )}
                </td>
                <td>
                  <button
                    type="button"
                    className={`btn-inspect${isActive ? " active" : ""}`}
                    onClick={() => onSelectStudent(row.originalIndex, true)}
                  >
                    {isActive ? "Selected" : "Inspect"}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ChunkHeatmapView({
  rows,
  thresholds,
  teacherChunks,
  selectedIndex,
  activePeerPair,
  onSelectStudent,
}) {
  const chunkCount = Math.max(
    teacherChunks.length,
    rows.reduce((max, r) => Math.max(max, r.chunkScores.length), 0)
  );

  if (chunkCount === 0) {
    return (
      <div className="grid-empty-box">
        Chunk-level heatmap data is unavailable for this saved record. Re-run the analysis to
        generate per-section scores.
      </div>
    );
  }

  const chunkIndices = Array.from({ length: chunkCount }, (_, i) => i);
  const hotspotAverages = chunkIndices.map((cIdx) => {
    const sum = rows.reduce((acc, r) => acc + Number(r.chunkScores[cIdx] || 0), 0);
    return rows.length > 0 ? Math.round(sum / rows.length) : 0;
  });

  return (
    <div className="heatmap-section">
      <div className="heatmap-legend">
        <span>Teacher Reference Sections (100-word chunks) vs Students:</span>
        <div className="heat-scale">
          <i className="heat-cell heat-zero" /> 0%
          <i className="heat-cell heat-low" /> 1–19%
          <i className="heat-cell heat-mid" /> 20–49%
          <i className="heat-cell heat-high" /> 50%+
        </div>
      </div>

      <div className="grid-table-wrap">
        <table className="heatmap-table">
          <thead>
            <tr>
              <th className="sticky-col">Student Submission</th>
              <th>Overall</th>
              {chunkIndices.map((cIdx) => {
                const preview = teacherChunks[cIdx]?.text
                  ? teacherChunks[cIdx].text.slice(0, 75)
                  : "";
                return (
                  <th
                    key={cIdx}
                    title={`Teacher Chunk ${cIdx + 1}${preview ? `: "${preview}..."` : ""}`}
                  >
                    C{cIdx + 1}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isActive = !activePeerPair && row.originalIndex === selectedIndex;
              return (
                <tr
                  key={`${row.studentName}-${row.originalIndex}`}
                  className={isActive ? "active-row" : ""}
                >
                  <td className="sticky-col">
                    <button
                      type="button"
                      className="heat-student-btn"
                      onClick={() => onSelectStudent(row.originalIndex, true)}
                      title={row.studentName}
                    >
                      {row.studentName}
                    </button>
                  </td>
                  <td className="mono">
                    <span className={`risk-pill ${row.risk.key}`}>{row.score}%</span>
                  </td>
                  {chunkIndices.map((cIdx) => {
                    const val = Number(row.chunkScores[cIdx] || 0);
                    return (
                      <td key={cIdx}>
                        <button
                          type="button"
                          className={`heat-tile ${getHeatTier(val, thresholds)}`}
                          title={`${row.studentName} · Ref Chunk ${cIdx + 1}: ${val}% overlap`}
                          onClick={() => onSelectStudent(row.originalIndex, true)}
                        >
                          {val}%
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td className="sticky-col">
                <strong>Class Chunk Avg</strong>
              </td>
              <td className="mono">—</td>
              {hotspotAverages.map((avg, cIdx) => (
                <td key={cIdx}>
                  <span className={`heat-tile foot ${getHeatTier(avg, thresholds)}`}>{avg}%</span>
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

function PeerCrossMatrixView({ peerMatrix, thresholds, activePeerPair, onSelectPeerPair }) {
  if (!peerMatrix || peerMatrix.names.length < 2) {
    return (
      <div className="grid-empty-box">
        Upload at least 2 student submissions in Teacher Mode to check peer-to-peer similarity.
      </div>
    );
  }

  const flaggedPairs = peerMatrix.pairs
    .filter((p) => p.score >= thresholds.moderateMin)
    .slice(0, 6);

  return (
    <div className="peer-matrix-wrap">
      <div className="peer-matrix-note">
        <span>
          Cross-checking student submissions against each other helps catch peer copying that may
          not appear in the Teacher Reference. Click any cell to inspect those two students
          side-by-side.
        </span>
      </div>

      {flaggedPairs.length > 0 && (
        <div className="peer-top-pairs">
          {flaggedPairs.map((pair) => {
            const meta = getRiskMeta(pair.score, thresholds);
            const isSelected =
              activePeerPair &&
              ((activePeerPair.i === pair.i && activePeerPair.j === pair.j) ||
                (activePeerPair.i === pair.j && activePeerPair.j === pair.i));
            return (
              <button
                key={`${pair.i}-${pair.j}`}
                type="button"
                className={`peer-pair-chip${isSelected ? " active" : ""}`}
                onClick={() => onSelectPeerPair(pair.i, pair.j)}
              >
                <span className="peer-pair-names">
                  {pair.nameA} ↔ {pair.nameB}
                </span>
                <span className={`risk-pill ${meta.key}`}>{pair.score}%</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="grid-table-wrap">
        <table className="heatmap-table peer-table">
          <thead>
            <tr>
              <th className="sticky-col">Student</th>
              {peerMatrix.names.map((name, idx) => (
                <th key={idx} title={name}>
                  S{idx + 1}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {peerMatrix.names.map((rowName, i) => (
              <tr key={i}>
                <td className="sticky-col">
                  <span className="peer-row-label" title={rowName}>
                    <strong className="mono">S{i + 1}</strong> {rowName}
                  </span>
                </td>
                {peerMatrix.names.map((colName, j) => {
                  const val = peerMatrix.matrix[i][j];
                  const isSelf = i === j;
                  const isSelected =
                    activePeerPair &&
                    ((activePeerPair.i === i && activePeerPair.j === j) ||
                      (activePeerPair.i === j && activePeerPair.j === i));
                  return (
                    <td key={j}>
                      {isSelf ? (
                        <span className="heat-tile self">—</span>
                      ) : (
                        <button
                          type="button"
                          className={`heat-tile ${getHeatTier(val, thresholds)}${isSelected ? " selected" : ""}`}
                          title={`${rowName} vs ${colName}: ${val}% peer similarity`}
                          onClick={() => onSelectPeerPair(i, j)}
                        >
                          {val}%
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TeacherGridDashboard({
  items,
  teacherName,
  teacherText,
  selectedIndex,
  onSelectStudent,
  onSelectPeerPair,
  activePeerPair,
  onExportCsv,
  thresholds = DEFAULT_RISK_THRESHOLDS,
  onThresholdsChange,
}) {
  const [viewMode, setViewMode] = useState("cards"); // "cards" | "table" | "heatmap" | "peer"
  const [riskFilter, setRiskFilter] = useState("all"); // "all" | "high" | "mid" | "low"
  const [sortBy, setSortBy] = useState("score-desc");
  const [searchQuery, setSearchQuery] = useState("");

  const safeThresholds = useMemo(() => normalizeRiskThresholds(thresholds), [thresholds]);
  const metrics = useMemo(
    () => computeTeacherBatchMetrics(items, safeThresholds),
    [items, safeThresholds]
  );
  const rows = useMemo(
    () => normalizeRows(items, teacherText, safeThresholds),
    [items, teacherText, safeThresholds]
  );
  const teacherChunks = useMemo(() => createChunksLinear(teacherText || "", 100), [teacherText]);
  const gramSize = Number(items[0]?.gramSize || 4);

  const peerMatrix = useMemo(() => {
    if (viewMode !== "peer" || items.length < 2) return null;
    return computePeerCrossMatrix(items, { gramSize });
  }, [viewMode, items, gramSize]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = rows.filter((row) => {
      if (riskFilter !== "all" && row.risk.key !== riskFilter) return false;
      if (q && !row.studentName.toLowerCase().includes(q)) return false;
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case "score-asc":
          return a.score - b.score;
        case "phrases-desc":
          return b.matchedPhrases - a.matchedPhrases || b.score - a.score;
        case "words-desc":
          return b.words - a.words;
        case "name-asc":
          return a.studentName.localeCompare(b.studentName);
        case "score-desc":
        default:
          return b.score - a.score || b.matchedPhrases - a.matchedPhrases;
      }
    });
    return sorted;
  }, [rows, riskFilter, searchQuery, sortBy]);

  const totalCount = metrics.totalStudents || 1;
  const highPct = Math.round((metrics.highCount / totalCount) * 100);
  const midPct = Math.round((metrics.moderateCount / totalCount) * 100);
  const lowPct = Math.max(0, 100 - highPct - midPct);

  return (
    <section className="teacher-dashboard" aria-label="Classroom grid overview">
      {/* Batch Overview KPIs + Distribution */}
      <div className="batch-summary-card">
        <div className="batch-summary-head">
          <div>
            <span className="batch-eyebrow">Classroom Batch Overview</span>
            <h2>
              {teacherName || "Teacher Reference"} vs {metrics.totalStudents} Student{" "}
              {metrics.totalStudents === 1 ? "Submission" : "Submissions"}
            </h2>
          </div>

          <button type="button" className="btn btn-ghost btn-sm" onClick={onExportCsv}>
            <Icon name="download" />
            Export Batch CSV
          </button>
        </div>

        <div className="batch-kpis-grid">
          <div className="kpi-box">
            <span className="kpi-lbl">Students</span>
            <strong className="kpi-val">{metrics.totalStudents}</strong>
            <span className="kpi-sub">Total evaluated</span>
          </div>
          <div className="kpi-box">
            <span className="kpi-lbl">Class Average</span>
            <strong className="kpi-val">{metrics.avgSim}%</strong>
            <span className="kpi-sub">
              Range: {metrics.minSim}% – {metrics.maxSim}%
            </span>
          </div>
          <div className="kpi-box danger">
            <span className="kpi-lbl">Flagged (&ge;{safeThresholds.moderateMin}%)</span>
            <strong className="kpi-val">{metrics.flagged}</strong>
            <span className="kpi-sub">
              {metrics.highCount} high risk (&ge;{safeThresholds.highMin}%)
            </span>
          </div>
          <div className="kpi-box good">
            <span className="kpi-lbl">Clean (&lt;{safeThresholds.moderateMin}%)</span>
            <strong className="kpi-val">{metrics.clean}</strong>
            <span className="kpi-sub">{metrics.totalMatches} total matched phrases</span>
          </div>
        </div>

        <div className="risk-dist-wrap">
          <div className="risk-dist-bar" role="img" aria-label="Classroom risk distribution">
            {metrics.highCount > 0 && (
              <div className="dist-seg high" style={{ width: `${highPct}%` }} />
            )}
            {metrics.moderateCount > 0 && (
              <div className="dist-seg mid" style={{ width: `${midPct}%` }} />
            )}
            {metrics.clean > 0 && (
              <div className="dist-seg low" style={{ width: `${lowPct}%` }} />
            )}
          </div>
          <div className="risk-dist-legend">
            <span>
              <i className="dot high" /> High Risk (&ge;{safeThresholds.highMin}%):{" "}
              <b>{metrics.highCount}</b>
            </span>
            <span>
              <i className="dot mid" /> Moderate ({safeThresholds.moderateMin}–
              {safeThresholds.highMin - 1}%): <b>{metrics.moderateCount}</b>
            </span>
            <span>
              <i className="dot low" /> Clean (&lt;{safeThresholds.moderateMin}%):{" "}
              <b>{metrics.clean}</b>
            </span>
            {onThresholdsChange && (
              <div className="threshold-inline-controls">
                <label>
                  Mod &ge;
                  <input
                    type="number"
                    min={5}
                    max={75}
                    value={safeThresholds.moderateMin}
                    onChange={(e) =>
                      onThresholdsChange(
                        normalizeRiskThresholds({ ...safeThresholds, moderateMin: e.target.value })
                      )
                    }
                  />
                  %
                </label>
                <label>
                  High &ge;
                  <input
                    type="number"
                    min={15}
                    max={95}
                    value={safeThresholds.highMin}
                    onChange={(e) =>
                      onThresholdsChange(
                        normalizeRiskThresholds({ ...safeThresholds, highMin: e.target.value })
                      )
                    }
                  />
                  %
                </label>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* View Switcher + Filter Toolbar */}
      <div className="grid-controls-bar">
        <div className="view-switcher" role="tablist" aria-label="Report view mode">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "cards"}
            className={`view-tab${viewMode === "cards" ? " active" : ""}`}
            onClick={() => setViewMode("cards")}
          >
            <Icon name="grid" />
            Grid View
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "table"}
            className={`view-tab${viewMode === "table" ? " active" : ""}`}
            onClick={() => setViewMode("table")}
          >
            <Icon name="list" />
            Table View
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "heatmap"}
            className={`view-tab${viewMode === "heatmap" ? " active" : ""}`}
            onClick={() => setViewMode("heatmap")}
          >
            <Icon name="layers" />
            Chunk Heatmap
          </button>
          {items.length >= 2 && (
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "peer"}
              className={`view-tab${viewMode === "peer" ? " active" : ""}`}
              onClick={() => setViewMode("peer")}
            >
              <Icon name="users" />
              Peer Cross-Check
            </button>
          )}
        </div>

        {viewMode !== "peer" && (
          <div className="grid-filters-row">
            <div className="grid-search-wrap">
              <Icon name="search" />
              <input
                type="search"
                className="grid-search-input"
                placeholder="Search student file..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search student submissions"
              />
            </div>

            <div className="risk-filter-pills">
              <button
                type="button"
                className={`rf-pill${riskFilter === "all" ? " active" : ""}`}
                onClick={() => setRiskFilter("all")}
              >
                All ({metrics.totalStudents})
              </button>
              <button
                type="button"
                className={`rf-pill high${riskFilter === "high" ? " active" : ""}`}
                onClick={() => setRiskFilter("high")}
              >
                High ({metrics.highCount})
              </button>
              <button
                type="button"
                className={`rf-pill mid${riskFilter === "mid" ? " active" : ""}`}
                onClick={() => setRiskFilter("mid")}
              >
                Moderate ({metrics.moderateCount})
              </button>
              <button
                type="button"
                className={`rf-pill low${riskFilter === "low" ? " active" : ""}`}
                onClick={() => setRiskFilter("low")}
              >
                Clean ({metrics.clean})
              </button>
            </div>

            <select
              className="grid-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort student submissions"
            >
              <option value="score-desc">Sort: Highest Similarity</option>
              <option value="score-asc">Sort: Lowest Similarity</option>
              <option value="phrases-desc">Sort: Most Matched Phrases</option>
              <option value="words-desc">Sort: Word Count</option>
              <option value="name-asc">Sort: Filename (A–Z)</option>
            </select>
          </div>
        )}
      </div>

      {/* Active View Body */}
      {viewMode === "peer" ? (
        <PeerCrossMatrixView
          peerMatrix={peerMatrix}
          thresholds={safeThresholds}
          activePeerPair={activePeerPair}
          onSelectPeerPair={onSelectPeerPair}
        />
      ) : filteredRows.length === 0 ? (
        <div className="grid-empty-box">
          No student submissions match your current search or risk filter.
        </div>
      ) : viewMode === "cards" ? (
        <StudentCardsGrid
          rows={filteredRows}
          thresholds={safeThresholds}
          selectedIndex={selectedIndex}
          activePeerPair={activePeerPair}
          onSelectStudent={onSelectStudent}
        />
      ) : viewMode === "table" ? (
        <StudentTableView
          rows={filteredRows}
          selectedIndex={selectedIndex}
          activePeerPair={activePeerPair}
          onSelectStudent={onSelectStudent}
        />
      ) : (
        <ChunkHeatmapView
          rows={filteredRows}
          thresholds={safeThresholds}
          teacherChunks={teacherChunks}
          selectedIndex={selectedIndex}
          activePeerPair={activePeerPair}
          onSelectStudent={onSelectStudent}
        />
      )}
    </section>
  );
}
