import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Navbar } from "../components/Navbar";
import { Icon } from "../components/Icons";
import { useAuth } from "../context/AuthContext";
import { useNotification } from "../context/NotificationContext";
import { api } from "../services/api";
import {
  buildDetailedReportPayload,
  formatBytes,
  formatDate,
  getFileType,
  getInitial,
  parseAnalysisSessions,
} from "../utils/formatters";
import "../styles/profile.css";

export function ProfilePage() {
  const { user, isAuthenticated, loading, logout, openAuthModal } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();

  const [files, setFiles] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [fetching, setFetching] = useState(false);

  const loadData = useCallback(async () => {
    if (!isAuthenticated) return;
    setFetching(true);
    try {
      const [fileDoc, resultDocs] = await Promise.all([
        api.getFileData().catch(() => null),
        api.getFileResults().catch(() => []),
      ]);

      const rawFiles = Array.isArray(fileDoc?.filedetails) ? fileDoc.filedetails : [];
      setFiles(rawFiles);
      setSessions(parseAnalysisSessions(resultDocs));
    } finally {
      setFetching(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    let totalSize = 0;
    let latestDate = null;

    files.forEach((f) => {
      totalSize += Number(f?.filesize ?? f?.size ?? 0);
      const dVal = f?.uploadedAt || f?.createdAt || f?.date || f?.timestamp;
      if (!dVal) return;
      const d = new Date(dVal);
      if (!Number.isNaN(d.getTime()) && (!latestDate || d > latestDate)) {
        latestDate = d;
      }
    });

    return {
      count: files.length,
      size: totalSize,
      analyses: sessions.length,
      lastUpload: latestDate
        ? formatDate(latestDate, "en-IN")
        : files.length > 0
        ? "Recently"
        : "—",
    };
  }, [files, sessions.length]);

  const handleRefresh = async () => {
    await loadData();
    showToast("Profile refreshed.");
  };

  const handleOpenLatestReport = () => {
    if (sessions.length === 0) {
      showToast("No saved analyses yet. Run an analysis first.");
      return;
    }
    const latest = sessions[0];
    const payload = buildDetailedReportPayload(latest.primaryItem, latest.mode, {
      batchItems: latest.items,
      activeIndex: 0,
      rawIndex: latest.rawIndex,
      sessionId: latest.sessionId,
      thresholds: latest.thresholds || undefined,
    });
    sessionStorage.setItem("reportData", JSON.stringify(payload));
    navigate("/report", { state: { report: payload } });
  };

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const displayName = user?.username || user?.email?.split("@")[0] || "User";
  const displayEmail = user?.email || "—";
  const initial = getInitial(user?.username, user?.email);
  const reversedFiles = useMemo(() => [...files].reverse(), [files]);

  return (
    <div className="dashboard-page">
      <Navbar variant="inner" />

      <main className="dash-container">
        {!loading && !isAuthenticated ? (
          <div className="auth-gate-card">
            <h2>Sign in to view your Profile</h2>
            <p>
              Access your uploaded assignments, storage summary, and past similarity analyses by
              logging into your AssignCheck account.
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
                <h1>My Profile</h1>
                <p>Manage your account and view your assignment activity.</p>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => navigate("/check")}
              >
                New Analysis
                <Icon name="arrowR" className="ic arrow" />
              </button>
            </div>

            {/* PROFILE HERO */}
            <section className="profile-card">
              <div className="profile-info">
                <div className="avatar">{initial}</div>
                <div className="profile-text">
                  <h2>{loading ? "Loading..." : displayName}</h2>
                  <p>{loading ? "Loading..." : displayEmail}</p>
                  <div className="status">
                    <span className="status-dot" />
                    Account Active
                  </div>
                </div>
              </div>

              <button type="button" className="logout-btn" onClick={handleLogout}>
                Logout
              </button>
            </section>

            {/* STATS */}
            <section className="stats">
              <div className="stat-card">
                <div className="stat-top">
                  <span className="stat-label">Uploaded Files</span>
                  <div className="stat-icon">↑</div>
                </div>
                <div className="stat-value">{stats.count}</div>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span className="stat-label">Storage Used</span>
                  <div className="stat-icon">◫</div>
                </div>
                <div className="stat-value">{formatBytes(stats.size)}</div>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span className="stat-label">Analyses</span>
                  <div className="stat-icon">✓</div>
                </div>
                <div className="stat-value">{stats.analyses}</div>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span className="stat-label">Last Upload</span>
                  <div className="stat-icon">◷</div>
                </div>
                <div className="stat-value" style={{ fontSize: 17 }}>
                  {stats.lastUpload}
                </div>
              </div>
            </section>

            {/* CONTENT GRID */}
            <section className="content-grid">
              {/* UPLOADED FILES */}
              <div className="card">
                <div className="card-header">
                  <div>
                    <div className="card-title">Uploaded Files</div>
                    <div className="card-subtitle">Your recently processed assignments</div>
                  </div>
                  <div className="file-count-pill">{files.length}</div>
                </div>

                {fetching ? (
                  <div className="empty-state">
                    <p>Loading uploaded files...</p>
                  </div>
                ) : reversedFiles.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">↑</div>
                    <h3>No files uploaded</h3>
                    <p>Upload assignments to start your first analysis.</p>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => navigate("/check")}
                    >
                      Start Analysis
                    </button>
                  </div>
                ) : (
                  <div className="profile-file-list">
                    {reversedFiles.map((file, idx) => {
                      const filename = file?.filename || file?.fileName || "Unknown File";
                      const type = getFileType(filename);
                      const filesize = Number(file?.filesize ?? file?.size ?? 0);
                      const fileDate =
                        file?.uploadedAt || file?.createdAt || file?.date || file?.timestamp;
                      return (
                        <div className="profile-file-item" key={`${filename}-${idx}`}>
                          <div className={`profile-file-icon ${type.className}`}>{type.label}</div>
                          <div className="profile-file-info">
                            <div className="profile-file-name" title={filename}>
                              {filename}
                            </div>
                            <div className="profile-file-meta">
                              {type.label}
                              {filesize ? ` • ${formatBytes(filesize)}` : ""}
                              {fileDate ? ` • ${formatDate(fileDate, "en-IN")}` : ""}
                              {Array.isArray(file?.chunks)
                                ? ` • ${file.chunks.length} chunks`
                                : ""}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* RIGHT SIDE */}
              <div>
                <div className="card" style={{ marginBottom: 20 }}>
                  <div className="card-header">
                    <div>
                      <div className="card-title">Quick Actions</div>
                      <div className="card-subtitle">Manage your workflow</div>
                    </div>
                  </div>
                  <div className="actions">
                    <button
                      type="button"
                      className="action-btn"
                      onClick={() => navigate("/check")}
                    >
                      <div className="action-icon">+</div>
                      <div className="action-content">
                        <div className="action-title">New Analysis</div>
                        <div className="action-desc">Compare assignments</div>
                      </div>
                      <div className="arrow">→</div>
                    </button>

                    <button
                      type="button"
                      className="action-btn"
                      onClick={handleOpenLatestReport}
                    >
                      <div className="action-icon">≡</div>
                      <div className="action-content">
                        <div className="action-title">Detailed Report</div>
                        <div className="action-desc">View latest analysis</div>
                      </div>
                      <div className="arrow">→</div>
                    </button>

                    <button
                      type="button"
                      className="action-btn"
                      onClick={() => navigate("/history")}
                    >
                      <div className="action-icon">◷</div>
                      <div className="action-content">
                        <div className="action-title">Analysis History</div>
                        <div className="action-desc">Browse past comparisons</div>
                      </div>
                      <div className="arrow">→</div>
                    </button>

                    <button type="button" className="action-btn" onClick={handleRefresh}>
                      <div className="action-icon">↻</div>
                      <div className="action-content">
                        <div className="action-title">Refresh Data</div>
                        <div className="action-desc">Sync uploaded files</div>
                      </div>
                      <div className="arrow">→</div>
                    </button>
                  </div>
                </div>

                <div className="card">
                  <div className="card-header">
                    <div>
                      <div className="card-title">Account Details</div>
                      <div className="card-subtitle">Your account information</div>
                    </div>
                  </div>
                  <div className="details">
                    <div className="detail-row">
                      <span className="detail-label">Name</span>
                      <span className="detail-value">{displayName}</span>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">Email</span>
                      <span className="detail-value">{displayEmail}</span>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">Status</span>
                      <span className="detail-value" style={{ color: "var(--good-fg)" }}>
                        Active
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
