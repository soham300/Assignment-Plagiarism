import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Navbar } from "../components/Navbar";
import { Icon } from "../components/Icons";
import { useAuth } from "../context/AuthContext";
import { useNotification } from "../context/NotificationContext";
import { api } from "../services/api";
import {
  buildDetailedReportPayload,
  formatDate,
  parseAnalysisSessions,
  safeSessionStorageSet,
} from "../utils/formatters";
import "../styles/profile.css";

export function HistoryPage() {
  const { isAuthenticated, loading, openAuthModal } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();

  const [sessions, setSessions] = useState([]);
  const [fetching, setFetching] = useState(false);
  const [filterMode, setFilterMode] = useState("all"); // all | students | teachers
  const [scoreFilter, setScoreFilter] = useState("all"); // all | high | mid | low
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const loadHistory = useCallback(async () => {
    if (!isAuthenticated) return;
    setFetching(true);
    try {
      const resultDocs = await api.getFileResults();
      setSessions(parseAnalysisSessions(resultDocs));
    } catch (err) {
      console.error("Failed to fetch history:", err);
      showToast("Could not load analysis history.");
    } finally {
      setFetching(false);
    }
  }, [isAuthenticated, showToast]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const stats = useMemo(() => {
    const total = sessions.length;
    const studentCount = sessions.filter((s) => s.mode === "students").length;
    const teacherCount = sessions.filter((s) => s.mode === "teachers").length;
    const avgScore = total
      ? Math.round(sessions.reduce((sum, s) => sum + s.score, 0) / total)
      : 0;
    return { total, studentCount, teacherCount, avgScore };
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((session) => {
      if (filterMode !== "all" && session.mode !== filterMode) return false;
      if (scoreFilter === "high" && session.score < 50) return false;
      if (scoreFilter === "mid" && (session.score < 20 || session.score >= 50)) return false;
      if (scoreFilter === "low" && session.score >= 20) return false;
      if (!q) return true;
      if ((session.title || "").toLowerCase().includes(q)) return true;
      return session.items.some((item) => {
        const names = [
          ...(Array.isArray(item.filenames) ? item.filenames : []),
          item.teacherName,
          item.studentName,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return names.includes(q);
      });
    });
  }, [sessions, filterMode, scoreFilter, searchQuery]);

  const handleRenameSubmit = async (session) => {
    if (!renameDraft.trim()) return;
    setBusyId(session.id);
    try {
      await api.renameHistorySession({
        rawIndex: session.rawIndex,
        sessionId: session.sessionId,
        title: renameDraft.trim(),
      });
      setSessions((prev) =>
        prev.map((s) => (s.id === session.id ? { ...s, title: renameDraft.trim() } : s))
      );
      setEditingId(null);
      showToast("Session renamed");
    } catch (err) {
      showToast(err.message || "Could not rename session");
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteSession = async (session) => {
    setBusyId(session.id);
    try {
      await api.deleteHistorySession({
        rawIndex: session.rawIndex,
        sessionId: session.sessionId,
      });
      setConfirmDeleteId(null);
      showToast("Session removed");
      await loadHistory();
    } catch (err) {
      showToast(err.message || "Could not delete session");
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenInWorkspace = (session) => {
    sessionStorage.setItem("lastSessionMode", session.mode);
    safeSessionStorageSet("lastSessionResult", session.items);
    navigate("/check", { state: { session } });
  };

  const handleOpenReport = (session) => {
    const payload = buildDetailedReportPayload(session.primaryItem, session.mode, {
      batchItems: session.items,
      activeIndex: 0,
      rawIndex: session.rawIndex,
      sessionId: session.sessionId,
      thresholds: session.thresholds || undefined,
      sessionTitle: session.title || "",
    });
    safeSessionStorageSet("reportData", payload);
    navigate("/report", { state: { report: payload } });
  };

  return (
    <div className="dashboard-page">
      <Navbar variant="inner" />

      <main className="dash-container">
        {!loading && !isAuthenticated ? (
          <div className="auth-gate-card">
            <h2>Sign in to view Analysis History</h2>
            <p>
              All your Student vs Student and Teacher vs Student similarity runs are saved to your
              account history automatically.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => openAuthModal("login")}
            >
              Login to Continue
            </button>
          </div>
        ) : (
          <>
            <div className="page-heading">
              <div>
                <h1>Analysis History</h1>
                <p>Review past comparisons, reopen side-by-side diffs, and export reports.</p>
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={loadHistory}>
                  <Icon name="refresh" />
                  Refresh
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => navigate("/check")}
                >
                  New Analysis
                  <Icon name="arrowR" className="ic arrow" />
                </button>
              </div>
            </div>

            <section className="stats">
              <div className="stat-card">
                <div className="stat-top">
                  <span className="stat-label">Total Analyses</span>
                  <div className="stat-icon">✓</div>
                </div>
                <div className="stat-value">{stats.total}</div>
              </div>
              <div className="stat-card">
                <div className="stat-top">
                  <span className="stat-label">Student vs Student</span>
                  <div className="stat-icon">⇄</div>
                </div>
                <div className="stat-value">{stats.studentCount}</div>
              </div>
              <div className="stat-card">
                <div className="stat-top">
                  <span className="stat-label">Teacher vs Student</span>
                  <div className="stat-icon">★</div>
                </div>
                <div className="stat-value">{stats.teacherCount}</div>
              </div>
              <div className="stat-card">
                <div className="stat-top">
                  <span className="stat-label">Average Similarity</span>
                  <div className="stat-icon">%</div>
                </div>
                <div className="stat-value">{stats.avgScore}%</div>
              </div>
            </section>

            <div className="history-toolbar">
              <div className="filter-tabs">
                <button
                  type="button"
                  className={`filter-tab${filterMode === "all" ? " active" : ""}`}
                  onClick={() => setFilterMode("all")}
                >
                  All ({stats.total})
                </button>
                <button
                  type="button"
                  className={`filter-tab${filterMode === "students" ? " active" : ""}`}
                  onClick={() => setFilterMode("students")}
                >
                  Student vs Student ({stats.studentCount})
                </button>
                <button
                  type="button"
                  className={`filter-tab${filterMode === "teachers" ? " active" : ""}`}
                  onClick={() => setFilterMode("teachers")}
                >
                  Teacher vs Student ({stats.teacherCount})
                </button>
              </div>

              <div className="history-search-group">
                <select
                  className="score-filter-select"
                  value={scoreFilter}
                  onChange={(e) => setScoreFilter(e.target.value)}
                  aria-label="Filter by similarity score"
                >
                  <option value="all">All Scores</option>
                  <option value="high">High Risk (&ge;50%)</option>
                  <option value="mid">Moderate (20–49%)</option>
                  <option value="low">Clean (&lt;20%)</option>
                </select>
                <input
                  type="search"
                  className="search-input"
                  placeholder="Search by title or filename..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {fetching ? (
              <div className="card">
                <div className="empty-state">
                  <p>Loading analysis history...</p>
                </div>
              </div>
            ) : filteredSessions.length === 0 ? (
              <div className="card">
                <div className="empty-state">
                  <div className="empty-icon">◷</div>
                  <h3>No analyses found</h3>
                  <p>
                    {sessions.length === 0
                      ? "Run your first comparison to see saved analyses here."
                      : "No analyses matched your current filter or search query."}
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => navigate("/check")}
                  >
                    Analyze Assignment
                  </button>
                </div>
              </div>
            ) : (
              <div className="history-list">
                {filteredSessions.map((session) => {
                  const primary = session.primaryItem;
                  const scoreClass =
                    session.score >= 50 ? "high" : session.score >= 20 ? "mid" : "low";
                  const defaultTitle =
                    session.mode === "teachers"
                      ? `${primary.teacherName || primary.filenames?.[0] || "Reference"} vs ${
                          session.items.length
                        } student${session.items.length === 1 ? "" : "s"}`
                      : (primary.filenames || []).join(" vs ") || "Assignment Comparison";
                  const title = session.title || defaultTitle;
                  const matchCount = session.items.reduce(
                    (sum, item) =>
                      sum +
                      (Array.isArray(item.filesecondmatches)
                        ? item.filesecondmatches.length
                        : Number(item.similarwords || 0)),
                    0
                  );
                  const isEditing = editingId === session.id;
                  const isConfirmDelete = confirmDeleteId === session.id;
                  const isBusy = busyId === session.id;

                  return (
                    <div className="history-card" key={session.id}>
                      <div className="history-main">
                        <div className="history-badges">
                          <span className={`mode-pill ${session.mode}`}>
                            {session.mode === "teachers"
                              ? "Teacher vs Student"
                              : "Student vs Student"}
                          </span>
                          <span className={`score-pill ${scoreClass}`}>
                            {session.score}% Similarity
                          </span>
                        </div>
                        {isEditing ? (
                          <div className="history-rename-row">
                            <input
                              type="text"
                              className="history-rename-input"
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleRenameSubmit(session);
                                if (e.key === "Escape") setEditingId(null);
                              }}
                              autoFocus
                            />
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={isBusy}
                              onClick={() => handleRenameSubmit(session)}
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setEditingId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="history-title">{title}</div>
                        )}
                        <div className="history-meta">
                          {matchCount} matching phrase{matchCount === 1 ? "" : "s"}
                          {session.analyzedAt ? ` • Analyzed ${formatDate(session.analyzedAt)}` : ""}
                        </div>
                      </div>

                      <div className="history-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleOpenInWorkspace(session)}
                        >
                          Open Diff View
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleOpenReport(session)}
                        >
                          Full Report
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => {
                            setEditingId(session.id);
                            setRenameDraft(title);
                          }}
                        >
                          Rename
                        </button>
                        {isConfirmDelete ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm history-del-confirm"
                              disabled={isBusy}
                              onClick={() => handleDeleteSession(session)}
                            >
                              {isBusy ? "..." : "Confirm"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Keep
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm history-del-btn"
                            onClick={() => setConfirmDeleteId(session.id)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
