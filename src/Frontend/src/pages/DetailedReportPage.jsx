import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Navbar } from "../components/Navbar";
import { Icon } from "../components/Icons";
import { TeacherGridDashboard } from "../components/report/TeacherGridDashboard";
import { useAuth } from "../context/AuthContext";
import { useNotification } from "../context/NotificationContext";
import { api } from "../services/api";
import {
  buildDetailedReportPayload,
  DEFAULT_RISK_THRESHOLDS,
  exportTeacherResultsCsv,
  formatDate,
  formatShortFileSize,
  getRiskMeta,
  normalizeRiskThresholds,
  parseAnalysisSessions,
  safeSessionStorageSet,
} from "../utils/formatters";
import {
  buildHighlightedParagraphsFromGrams,
  buildHighlightedParagraphsFromMatches,
  compareTwoTexts,
  computeChunkScoresFromTexts,
} from "../utils/plagiarism";
import "../styles/report.css";

function getSimilarityStatus(value) {
  if (value <= 10) return { label: "Low Similarity", bg: "var(--good-soft)", color: "var(--good-fg)" };
  if (value <= 25) return { label: "Moderate Similarity", bg: "var(--warn-soft)", color: "var(--warn-fg)" };
  if (value <= 50) return { label: "High Similarity", bg: "var(--danger-soft)", color: "var(--danger-fg)" };
  return { label: "Very High Similarity", bg: "var(--danger-soft)", color: "var(--danger-fg)" };
}

function generateReportId(report) {
  if (report?.reportId) return report.reportId;
  const date = new Date(report?.analyzedAt || Date.now());
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `AC-${y}-${m}${d}`;
}

function HighlightedReportDocument({ paragraphs, markRefs, activeMatchIdx }) {
  return paragraphs.map((para, i) => (
    <p key={i}>
      {para.map((seg, j) => {
        if (seg.isMatch) {
          const isFocused = seg.matchIdx === activeMatchIdx;
          return (
            <mark
              key={j}
              ref={(el) => {
                if (el && typeof seg.matchIdx === "number") {
                  markRefs.current[seg.matchIdx] = el;
                }
              }}
              className={`hl match${isFocused ? " focused" : ""}`}
            >
              {seg.text}
            </mark>
          );
        }
        return <span key={j}>{seg.text}</span>;
      })}
    </p>
  ));
}

export function DetailedReportPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { showToast } = useNotification();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [activePeerPair, setActivePeerPair] = useState(null);
  const [wideView, setWideView] = useState(true);
  const [thresholds, setThresholds] = useState({ ...DEFAULT_RISK_THRESHOLDS });
  const [remarksDraft, setRemarksDraft] = useState("");
  const [savingReview, setSavingReview] = useState(false);
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [syncScroll, setSyncScroll] = useState(true);

  const inspectorRef = useRef(null);
  const markARefs = useRef([]);
  const markBRefs = useRef([]);
  const panelABodyRef = useRef(null);
  const panelBBodyRef = useRef(null);
  const isSyncingRef = useRef(false);

  useEffect(() => {
    let active = true;

    async function load() {
      const incoming = location.state?.report;
      if (incoming) {
        setReport(incoming);
        setSelectedIndex(Number(incoming.activeIndex || 0));
        setThresholds(normalizeRiskThresholds(incoming.thresholds || DEFAULT_RISK_THRESHOLDS));
        setLoading(false);
        return;
      }

      const rawReport =
        sessionStorage.getItem("reportData") || sessionStorage.getItem("selectedReport");
      if (rawReport) {
        try {
          const parsed = JSON.parse(rawReport);
          const normalized =
            parsed.similarity !== undefined
              ? parsed
              : buildDetailedReportPayload(parsed, parsed.mode || "students");
          setReport(normalized);
          setSelectedIndex(Number(normalized?.activeIndex || 0));
          setThresholds(normalizeRiskThresholds(normalized?.thresholds || DEFAULT_RISK_THRESHOLDS));
          setLoading(false);
          return;
        } catch {
          // fallback below
        }
      }

      const lastResultRaw = sessionStorage.getItem("lastSessionResult");
      const lastMode = sessionStorage.getItem("lastSessionMode") || "students";
      if (lastResultRaw) {
        try {
          const parsed = JSON.parse(lastResultRaw);
          const list = Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
          if (list.length > 0) {
            const payload = buildDetailedReportPayload(list[0], lastMode, {
              batchItems: list,
              activeIndex: 0,
            });
            setReport(payload);
            setSelectedIndex(0);
            setLoading(false);
            return;
          }
        } catch {
          // fallback below
        }
      }

      if (isAuthenticated) {
        try {
          const docs = await api.getFileResults();
          const sessions = parseAnalysisSessions(docs);
          if (active && sessions.length > 0) {
            const payload = buildDetailedReportPayload(
              sessions[0].primaryItem,
              sessions[0].mode,
              {
                batchItems: sessions[0].items,
                activeIndex: 0,
                rawIndex: sessions[0].rawIndex,
                sessionId: sessions[0].sessionId,
                thresholds: sessions[0].thresholds || undefined,
              }
            );
            setReport(payload);
            setThresholds(normalizeRiskThresholds(payload?.thresholds || DEFAULT_RISK_THRESHOLDS));
            setSelectedIndex(0);
          }
        } catch (err) {
          console.error("Could not load latest report:", err);
        }
      }

      if (active) setLoading(false);
    }

    load();
    return () => {
      active = false;
    };
  }, [location.state, isAuthenticated]);

  const batchItems = useMemo(() => {
    if (!report) return [];
    if (Array.isArray(report.batchItems) && report.batchItems.length > 0) {
      return report.batchItems;
    }
    return [];
  }, [report]);

  const isTeacherMode = report?.mode === "teachers";
  const hasTeacherGrid = isTeacherMode && batchItems.length > 0;
  const teacherRefName =
    batchItems[0]?.teacherName || report?.filenames?.[0] || "Teacher Reference";
  const teacherRefText = batchItems[0]?.textA || report?.textA || "";

  // Derive currently inspected report (Teacher vs selected student, Peer cross-check, or Student pair)
  const activeReport = useMemo(() => {
    if (!report) return null;

    if (activePeerPair && batchItems[activePeerPair.i] && batchItems[activePeerPair.j]) {
      const itemA = batchItems[activePeerPair.i];
      const itemB = batchItems[activePeerPair.j];
      const nameA =
        itemA.studentName || itemA.filenames?.[1] || `Student ${activePeerPair.i + 1}`;
      const nameB =
        itemB.studentName || itemB.filenames?.[1] || `Student ${activePeerPair.j + 1}`;
      const comparison = compareTwoTexts(nameA, itemA.textB || "", nameB, itemB.textB || "");
      return buildDetailedReportPayload(
        {
          ...comparison,
          analyzedAt: report.analyzedAt,
        },
        "students",
        { isPeerCrossCheck: true }
      );
    }

    if (batchItems.length > 0) {
      const safeIdx = Math.min(Math.max(0, selectedIndex), batchItems.length - 1);
      const selectedItem = batchItems[safeIdx];
      return buildDetailedReportPayload(
        {
          ...selectedItem,
          textA: selectedItem.textA || (isTeacherMode ? teacherRefText : ""),
        },
        report.mode,
        {
          analyzedAt: selectedItem.analyzedAt || report.analyzedAt,
        }
      );
    }

    return report;
  }, [report, batchItems, selectedIndex, activePeerPair]);

  const { paragraphsA, paragraphsB, totalMatchMarks } = useMemo(() => {
    if (!activeReport) return { paragraphsA: [], paragraphsB: [], totalMatchMarks: 0 };

    markARefs.current = [];
    markBRefs.current = [];

    const activeGramSize = Number(activeReport.gramSize || 4);
    const hasGrams =
      Array.isArray(activeReport.commonGramsSet) && activeReport.commonGramsSet.length > 0;
    const pA = activeReport.textA
      ? hasGrams
        ? buildHighlightedParagraphsFromGrams(
            activeReport.textA,
            activeReport.commonGramsSet,
            activeGramSize
          )
        : buildHighlightedParagraphsFromMatches(
            activeReport.textA,
            activeReport.filefirstmatches || []
          )
      : [];
    const pB = activeReport.textB
      ? hasGrams
        ? buildHighlightedParagraphsFromGrams(
            activeReport.textB,
            activeReport.commonGramsSet,
            activeGramSize
          )
        : buildHighlightedParagraphsFromMatches(
            activeReport.textB,
            activeReport.filesecondmatches || []
          )
      : [];

    const countMarks = (paras) =>
      paras.reduce((acc, para) => acc + para.filter((seg) => seg.isMatch).length, 0);
    const countA = countMarks(pA);
    const countB = countMarks(pB);

    return {
      paragraphsA: pA,
      paragraphsB: pB,
      totalMatchMarks: countB > 0 ? countB : countA,
    };
  }, [activeReport]);

  useEffect(() => {
    setActiveMatchIdx(0);
    const current = batchItems[selectedIndex];
    setRemarksDraft(current?.remarks || "");
  }, [selectedIndex, activePeerPair, batchItems]);

  const handleSaveReview = async (nextVerdict, nextRemarks = remarksDraft) => {
    if (!hasTeacherGrid || activePeerPair) return;
    const safeIdx = Math.min(Math.max(0, selectedIndex), batchItems.length - 1);
    const targetItem = batchItems[safeIdx];
    if (!targetItem) return;

    const cleanVerdict = nextVerdict !== undefined ? nextVerdict : targetItem.verdict || "";
    const cleanRemarks = String(nextRemarks || "");

    const updatedBatch = batchItems.map((item, idx) =>
      idx === safeIdx ? { ...item, verdict: cleanVerdict, remarks: cleanRemarks } : item
    );
    const updatedReport = {
      ...report,
      verdict: cleanVerdict,
      remarks: cleanRemarks,
      batchItems: updatedBatch,
      activeIndex: safeIdx,
    };

    setReport(updatedReport);
    safeSessionStorageSet("reportData", updatedReport);
    safeSessionStorageSet("lastSessionResult", updatedBatch);

    if (isAuthenticated && (report.sessionId || typeof report.rawIndex === "number")) {
      setSavingReview(true);
      try {
        await api.saveStudentReview({
          rawIndex: report.rawIndex,
          sessionId: report.sessionId,
          itemIndex: safeIdx,
          studentName: targetItem.studentName || targetItem.filenames?.[1],
          verdict: cleanVerdict,
          remarks: cleanRemarks,
        });
        showToast("Student review saved");
      } catch (err) {
        showToast(err.message || "Saved locally (could not sync to server)");
      } finally {
        setSavingReview(false);
      }
    } else {
      showToast("Review updated");
    }
  };

  const handleSelectStudent = (idx, shouldScroll = false) => {
    setActivePeerPair(null);
    setSelectedIndex(idx);
    if (shouldScroll) {
      requestAnimationFrame(() => {
        inspectorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  };

  const handleSelectPeerPair = (i, j) => {
    setActivePeerPair({ i, j });
    requestAnimationFrame(() => {
      inspectorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const scrollToMatch = (idx) => {
    setActiveMatchIdx(idx);
    const markB = markBRefs.current[idx];
    const markA = markARefs.current[idx];
    if (markB) markB.scrollIntoView({ behavior: "smooth", block: "center" });
    if (markA) markA.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handlePanelScroll = (source) => {
    if (!syncScroll || isSyncingRef.current) return;
    const elA = panelABodyRef.current;
    const elB = panelBBodyRef.current;
    if (!elA || !elB) return;

    isSyncingRef.current = true;
    if (source === "A") {
      const pct = elA.scrollTop / (elA.scrollHeight - elA.clientHeight || 1);
      elB.scrollTop = pct * (elB.scrollHeight - elB.clientHeight);
    } else {
      const pct = elB.scrollTop / (elB.scrollHeight - elB.clientHeight || 1);
      elA.scrollTop = pct * (elA.scrollHeight - elA.clientHeight);
    }
    setTimeout(() => {
      isSyncingRef.current = false;
    }, 40);
  };

  if (loading) {
    return (
      <div className="report-page">
        <Navbar variant="inner" />
        <main className="report-container">
          <div className="no-report-card">
            <h2>Loading report...</h2>
          </div>
        </main>
      </div>
    );
  }

  if (!report || !activeReport) {
    return (
      <div className="report-page">
        <Navbar variant="inner" />
        <main className="report-container">
          <div className="no-report-card">
            <h2>No Report Available</h2>
            <p>
              Run an assignment comparison first, or select a past report from your Analysis History.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <button type="button" className="btn btn-primary" onClick={() => navigate("/check")}>
                Analyze Assignment
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => navigate("/history")}>
                View History
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const similarity = Math.min(100, Math.max(0, Number(activeReport.similarity || 0)));
  const status = getSimilarityStatus(similarity);
  const degree = (similarity / 100) * 360;
  const matchingSections = Number(activeReport.matchingSections || 0);
  const longestMatchWords = Number(activeReport.longestMatchWords || 0);
  const activeGramSize = Number(activeReport.gramSize || 4);
  const activeChunkScores =
    Array.isArray(activeReport.chunkScores) && activeReport.chunkScores.length > 0
      ? activeReport.chunkScores
      : activeReport.textA && activeReport.textB
      ? computeChunkScoresFromTexts(activeReport.textA, activeReport.textB, activeGramSize)
      : [];
  const matchedChunksCount = activeChunkScores.filter((s) => s > 0).length;
  const chunkCountA = activeReport.chunkCountA || activeChunkScores.length || 1;
  const uniqueContentPct = Math.max(0, 100 - similarity);

  const breakdownRows = [
    {
      name: "Matched Phrase Sections",
      value: `${matchingSections}`,
      type: matchingSections > 0 ? "danger" : "good",
      badge: matchingSections > 0 ? "Detected" : "Clear",
    },
    {
      name: "Longest Contiguous Match",
      value: `${longestMatchWords} words`,
      type: longestMatchWords >= 12 ? "danger" : longestMatchWords >= 6 ? "warning" : "good",
      badge: longestMatchWords >= 12 ? "High" : longestMatchWords >= 6 ? "Moderate" : "Low",
    },
    {
      name: `Shared ${activeGramSize}-Gram Sequences`,
      value: `${activeReport.similarWords || 0}`,
      type: (activeReport.similarWords || 0) > 0 ? "warning" : "good",
      badge: (activeReport.similarWords || 0) > 0 ? "Matched" : "None",
    },
    {
      name: "Reference Chunk Coverage",
      value: `${matchedChunksCount} / ${chunkCountA}`,
      type: matchedChunksCount > 0 ? "warning" : "good",
      badge: `${Math.round((matchedChunksCount / chunkCountA) * 100)}%`,
    },
    {
      name: "Estimated Unique Content",
      value: `${uniqueContentPct}%`,
      type: uniqueContentPct >= 80 ? "good" : uniqueContentPct >= 50 ? "warning" : "danger",
      badge: uniqueContentPct >= 80 ? "Original" : "Review",
    },
    {
      name: "Evaluation Window",
      value: `100w / ${activeGramSize}-gram`,
      type: "good",
      badge: "Jaccard",
    },
  ];

  const findings = [
    matchingSections > 0
      ? {
          icon: "C",
          title: "Matching textual overlap detected",
          description: `${matchingSections} phrase section${
            matchingSections === 1 ? "" : "s"
          } share overlapping 4-grams${
            longestMatchWords > 0 ? ` (longest contiguous match: ${longestMatchWords} words)` : ""
          }.`,
        }
      : {
          icon: "✓",
          title: "No significant overlap found",
          description: "No multi-word overlapping 4-gram phrases were flagged in this comparison.",
        },
    {
      icon: "4G",
      title: "100-word linear chunk Jaccard evaluation",
      description: `Computed across ${chunkCountA} and ${
        activeReport.chunkCountB || 1
      } linear 100-word chunks.`,
    },
  ];

  const sources = Array.isArray(activeReport.sources) ? activeReport.sources : [];
  const headerTitle = hasTeacherGrid
    ? `Classroom Report · ${teacherRefName}`
    : activeReport.fileName || "Assignment Analysis Report";

  return (
    <div className="report-page">
      <Navbar variant="inner" />

      <main className={`report-container${hasTeacherGrid && wideView ? " wide" : ""}`}>
        {/* Top File & Actions Header */}
        <header className="report-topbar">
          <div className="file-head-left">
            <div className="file-type-badge">
              {hasTeacherGrid ? "CLASS" : activeReport.fileType || "FILE"}
            </div>
            <div>
              <h1>{headerTitle}</h1>
              <div className="file-meta">
                {hasTeacherGrid
                  ? `Teacher Reference vs ${batchItems.length} Student ${
                      batchItems.length === 1 ? "Submission" : "Submissions"
                    }`
                  : activeReport.mode === "teachers"
                  ? "Teacher Reference Evaluation"
                  : "Peer Comparison"}
                {!hasTeacherGrid && activeReport.words > 0
                  ? ` · ${activeReport.words.toLocaleString()} words`
                  : ""}
                {!hasTeacherGrid && activeReport.pages > 0 ? ` · ${activeReport.pages} pages` : ""}
                {!hasTeacherGrid && activeReport.fileSize > 0
                  ? ` · ${formatShortFileSize(activeReport.fileSize)}`
                  : ""}
              </div>
              {(report.analyzedAt || activeReport.analyzedAt) && (
                <div className="report-date">
                  Analyzed {formatDate(report.analyzedAt || activeReport.analyzedAt)}
                </div>
              )}
            </div>
          </div>

          <div className="report-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate("/check")}>
              Back to Analyzer
            </button>
            {hasTeacherGrid && (
              <>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => exportTeacherResultsCsv(batchItems, "classroom_plagiarism_report.csv", thresholds)}
                >
                  <Icon name="download" />
                  Export CSV
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${wideView ? "btn-primary" : "btn-ghost"}`}
                  onClick={() => setWideView((prev) => !prev)}
                  title="Toggle grid width"
                >
                  <Icon name="maximize" />
                  {wideView ? "Standard Width" : "Wide Grid"}
                </button>
              </>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => window.print()}
            >
              <Icon name="printer" />
              Print
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                try {
                  const { downloadReportPdf } = await import("../utils/pdfReport");
                  if (downloadReportPdf({ report, activeReport, batchItems, thresholds })) {
                    showToast("PDF report downloaded");
                  }
                } catch (err) {
                  console.error("PDF generation failed:", err);
                  showToast("Could not generate PDF report");
                }
              }}
            >
              <Icon name="download" />
              Download PDF
            </button>
          </div>
        </header>

        {/* Teacher vs Student Full Classroom Grid Dashboard */}
        {hasTeacherGrid && (
          <TeacherGridDashboard
            items={batchItems}
            teacherName={teacherRefName}
            teacherText={teacherRefText}
            selectedIndex={selectedIndex}
            onSelectStudent={handleSelectStudent}
            onSelectPeerPair={handleSelectPeerPair}
            activePeerPair={activePeerPair}
            onExportCsv={() =>
              exportTeacherResultsCsv(batchItems, "classroom_plagiarism_report.csv", thresholds)
            }
            thresholds={thresholds}
            onThresholdsChange={setThresholds}
          />
        )}

        {/* Multi-pair switcher for Student vs Student batches */}
        {!hasTeacherGrid && batchItems.length > 1 && (
          <section className="pair-switcher-card">
            <div className="pair-switcher-label">
              Compared Pairs ({batchItems.length}) — click to inspect detailed report:
            </div>
            <div className="pair-switcher-pills">
              {batchItems.map((pair, idx) => {
                const score = Math.round(Number(pair.roundedscore ?? pair.similarity ?? 0));
                const risk = getRiskMeta(score);
                const label = Array.isArray(pair.filenames)
                  ? pair.filenames.join(" ↔ ")
                  : `Pair ${idx + 1}`;
                return (
                  <button
                    key={`${label}-${idx}`}
                    type="button"
                    className={`pair-pill${idx === selectedIndex ? " active" : ""}`}
                    onClick={() => handleSelectStudent(idx, false)}
                  >
                    <span>{label}</span>
                    <span className={`risk-pill ${risk.key}`}>{score}%</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Active Submission Inspector Header (in Teacher Grid mode) */}
        {hasTeacherGrid && (
          <section className="inspector-banner" ref={inspectorRef}>
            <div className="inspector-banner-left">
              <span className="inspector-eyebrow">
                {activePeerPair ? "Peer Cross-Check Inspector" : "Detailed Submission Inspector"}
              </span>
              <h2>
                {activePeerPair ? (
                  <>
                    {activeReport.filenames?.[0]} <span>vs</span> {activeReport.filenames?.[1]}
                  </>
                ) : (
                  <>
                    {activeReport.filenames?.[1] || `Student ${selectedIndex + 1}`}{" "}
                    <span>vs {teacherRefName}</span>
                  </>
                )}
              </h2>
            </div>

            <div className="inspector-banner-actions">
              {activePeerPair ? (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => setActivePeerPair(null)}
                >
                  Back to Teacher vs Student
                </button>
              ) : (
                batchItems.length > 1 && (
                  <div className="inspector-pager">
                    <button
                      type="button"
                      className="mn-btn"
                      onClick={() =>
                        handleSelectStudent(
                          (selectedIndex - 1 + batchItems.length) % batchItems.length
                        )
                      }
                    >
                      &larr; Prev
                    </button>
                    <span className="pager-count">
                      Student {selectedIndex + 1} / {batchItems.length}
                    </span>
                    <button
                      type="button"
                      className="mn-btn"
                      onClick={() => handleSelectStudent((selectedIndex + 1) % batchItems.length)}
                    >
                      Next &rarr;
                    </button>
                  </div>
                )
              )}
            </div>
          </section>
        )}

        {/* Teacher Verdict & Remarks Panel */}
        {hasTeacherGrid && !activePeerPair && (
          <section className="teacher-review-card" aria-label="Teacher verdict and remarks">
            <div className="trc-head">
              <h3>Teacher Review Verdict &amp; Remarks</h3>
              <div className="verdict-options">
                {["Pending Review", "Reviewed", "Cleared — Cited", "Flagged for Viva"].map(
                  (choice) => {
                    const currentVerdict =
                      batchItems[selectedIndex]?.verdict || "Pending Review";
                    return (
                      <button
                        key={choice}
                        type="button"
                        disabled={savingReview}
                        className={`verdict-choice${currentVerdict === choice ? " active" : ""}`}
                        onClick={() => handleSaveReview(choice, remarksDraft)}
                      >
                        {choice}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            <div className="remarks-row">
              <input
                type="text"
                className="remarks-input"
                placeholder="Add short review remarks for this submission (exported to CSV)..."
                value={remarksDraft}
                onChange={(e) => setRemarksDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSaveReview(batchItems[selectedIndex]?.verdict || "Reviewed", remarksDraft);
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={savingReview}
                onClick={() =>
                  handleSaveReview(batchItems[selectedIndex]?.verdict || "Reviewed", remarksDraft)
                }
              >
                {savingReview ? "Saving..." : "Save Note"}
              </button>
            </div>
          </section>
        )}

        {/* Score Overview */}
        <section className="score-overview">
          <div className="score-card">
            <div
              className="score-ring"
              style={{
                background: `conic-gradient(var(--primary) 0deg, var(--primary) ${degree}deg, var(--ring-track) ${degree}deg, var(--ring-track) 360deg)`,
              }}
            >
              <div className="score-ring-inner">
                <b>{similarity}%</b>
                <span>Similarity</span>
              </div>
            </div>
            <span
              className="score-status"
              style={{ background: status.bg, color: status.color }}
            >
              {status.label}
            </span>
          </div>

          <div className="summary-card">
            <div>
              <h2>Executive Summary</h2>
              <p className="summary-text">
                This comparison reports <strong>{similarity}% textual similarity</strong> between{" "}
                <strong>{activeReport.filenames?.[0] || "Document A"}</strong> and{" "}
                <strong>{activeReport.filenames?.[1] || "Document B"}</strong> using 100-word linear
                chunking and overlapping 4-gram Jaccard similarity.
              </p>
              <p className="summary-text" style={{ marginTop: 14, color: "var(--muted)" }}>
                Similarity scores highlight shared phrasing to guide human review — matching
                sections should always be inspected in context alongside citations and assignment
                instructions.
              </p>
            </div>
          </div>
        </section>

        {/* Metrics Grid */}
        <section className="metrics-grid">
          <div className="metric-card">
            <div className="metric-label">Overall Similarity</div>
            <div className="metric-value">{similarity}%</div>
            <div className="metric-change">{matchingSections} matching sections</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Shared 4-Grams</div>
            <div className="metric-value">{activeReport.similarWords || 0}</div>
            <div className="metric-change">Unique overlapping phrases</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Document Words</div>
            <div className="metric-value">{(activeReport.words || 0).toLocaleString()}</div>
            <div className="metric-change">Extracted word count</div>
          </div>
          <div className="metric-card">
            <div className="metric-label">Longest Match</div>
            <div className="metric-value">{longestMatchWords}w</div>
            <div className="metric-change">
              {activePeerPair
                ? "Peer cross-check"
                : activeReport.mode === "teachers"
                ? "Teacher + Student"
                : "Peer comparison"}
            </div>
          </div>
        </section>

        {/* Breakdown Metrics + Sources & Findings */}
        <section className="details-grid">
          <div className="section-card">
            <h2 className="section-title">Similarity Breakdown &amp; Integrity Metrics</h2>
            <div className="filter-list">
              {breakdownRows.map((row) => (
                <div className="filter-item" key={row.name}>
                  <span className={`filter-status ${row.type}`} />
                  <span className="filter-name">{row.name}</span>
                  <span className="filter-count">{row.value}</span>
                  <span className={`filter-badge badge-${row.type}`}>{row.badge}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="section-card">
            <h2 className="section-title">Compared Documents &amp; Findings</h2>
            <div className="source-list">
              {sources.map((src, idx) => (
                <div className="source-item" key={`${src.name}-${idx}`}>
                  <div className="source-number">{String(idx + 1).padStart(2, "0")}</div>
                  <div className="source-info">
                    <div className="source-name" title={src.name}>
                      {src.name}
                    </div>
                    <div className="source-url">
                      {activePeerPair ? "Student Submission" : src.url}
                    </div>
                  </div>
                  <div className="source-percent">{src.percentage ?? similarity}%</div>
                </div>
              ))}
            </div>

            {findings.map((finding) => (
              <div className="finding" key={finding.title}>
                <div className="finding-icon">{finding.icon}</div>
                <div>
                  <div className="finding-title">{finding.title}</div>
                  <div className="finding-description">{finding.description}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Phrase Jump Navigator */}
        {totalMatchMarks > 0 && (
          <div className="match-nav-bar">
            <div className="mn-left">
              <span className="mn-title">
                <Icon name="target" style={{ width: 16, height: 16 }} />
                Phrase Navigator:
              </span>
              <span className="mn-info">
                {totalMatchMarks} highlighted phrase segment{totalMatchMarks === 1 ? "" : "s"}
              </span>
            </div>
            <div className="mn-controls">
              <button
                type="button"
                className="mn-btn"
                disabled={totalMatchMarks <= 1}
                onClick={() => scrollToMatch((activeMatchIdx - 1 + totalMatchMarks) % totalMatchMarks)}
              >
                &uarr; Previous
              </button>
              <span className="mn-counter">
                {activeMatchIdx + 1} / {totalMatchMarks}
              </span>
              <button
                type="button"
                className="mn-btn"
                disabled={totalMatchMarks <= 1}
                onClick={() => scrollToMatch((activeMatchIdx + 1) % totalMatchMarks)}
              >
                Next &darr;
              </button>
              <label className="mn-sync-toggle">
                <input
                  type="checkbox"
                  checked={syncScroll}
                  onChange={(e) => setSyncScroll(e.target.checked)}
                />
                <span>Sync Scroll</span>
              </label>
            </div>
          </div>
        )}

        {/* Highlighted Text Preview */}
        {(paragraphsA.length > 0 || paragraphsB.length > 0) && (
          <section className="preview-grid">
            <div
              className="text-preview-box"
              ref={panelABodyRef}
              onScroll={() => handlePanelScroll("A")}
            >
              <h3>
                {activePeerPair
                  ? activeReport.filenames?.[0] || "Student A"
                  : activeReport.mode === "teachers"
                  ? `Teacher Ref · ${activeReport.filenames?.[0] || "Reference"}`
                  : activeReport.filenames?.[0] || "Document A"}
              </h3>
              <HighlightedReportDocument
                paragraphs={paragraphsA}
                markRefs={markARefs}
                activeMatchIdx={activeMatchIdx}
              />
            </div>

            <div
              className="text-preview-box"
              ref={panelBBodyRef}
              onScroll={() => handlePanelScroll("B")}
            >
              <h3>
                {activePeerPair
                  ? activeReport.filenames?.[1] || "Student B"
                  : activeReport.mode === "teachers"
                  ? `Student · ${activeReport.filenames?.[1] || "Submission"}`
                  : activeReport.filenames?.[1] || "Document B"}
              </h3>
              <HighlightedReportDocument
                paragraphs={paragraphsB}
                markRefs={markBRefs}
                activeMatchIdx={activeMatchIdx}
              />
            </div>
          </section>
        )}

        <footer className="report-footer">
          <span>AssignCheck · Detailed Analysis Report</span>
          <span>Report ID: {generateReportId(activeReport)}</span>
        </footer>
      </main>
    </div>
  );
}
