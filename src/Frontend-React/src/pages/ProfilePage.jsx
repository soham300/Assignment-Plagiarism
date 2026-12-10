import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import '../styles/profile.css';
import { getFileData, getFileResults } from '../utils/api';
import { fetchUserProfile, getToken } from '../utils/auth';
import { formatFileSize, getFileType } from '../utils/plagiarismEngine';

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(navigator.language || 'en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function extractFiles(res) {
  if (!res) return [];
  if (Array.isArray(res)) return res[0]?.filedetails || res;
  if (Array.isArray(res?.datafiles?.filedetails)) return res.datafiles.filedetails;
  if (Array.isArray(res?.filedetails)) return res.filedetails;
  return [];
}

function extractAnalyses(res) {
  if (!res) return [];
  if (Array.isArray(res)) return res[0]?.filesprocesed || res;
  if (Array.isArray(res?.datafiles?.filesprocesed)) return res.datafiles.filesprocesed;
  if (Array.isArray(res?.filesprocesed)) return res.filesprocesed;
  return [];
}

export default function ProfilePage({ user, onOpenAuth, showAlert }) {
  const [profile, setProfile] = useState(user || null);
  const [files, setFiles] = useState([]);
  const [analyses, setAnalyses] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!getToken()) {
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const [prof, fileDataRes, resultRes] = await Promise.all([
          fetchUserProfile().catch(() => null),
          getFileData().catch(() => null),
          getFileResults().catch(() => null),
        ]);

        if (cancelled) return;

        if (prof) setProfile(prof);
        setFiles(extractFiles(fileDataRes));
        setAnalyses(extractAnalyses(resultRes));
      } catch (err) {
        if (!cancelled) {
          showAlert?.(err.message || 'Unable to load profile data.', 'error');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [user, showAlert]);

  useEffect(() => {
    if (location.pathname === '/history' && !loading) {
      document.getElementById('historySection')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location.pathname, loading]);

  if (!getToken()) {
    return (
      <div className="profile-shell">
        <main className="profile-page">
          <section className="profile-card" style={{ maxWidth: '560px', margin: '40px auto' }}>
            <div className="profile-text">
              <h2>Sign in to view your Profile</h2>
              <p>Log in to see your uploaded files, usage stats, and plagiarism analysis history.</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onOpenAuth?.('login')}
              >
                Login
              </button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  const displayName = profile?.username || user?.username || 'User';
  const displayEmail = profile?.email || user?.email || '—';
  const initial = displayName.trim().charAt(0).toUpperCase() || 'U';
  const totalBytes = files.reduce((sum, f) => sum + (Number(f?.filesize ?? f?.size) || 0), 0);
  const lastUpload = files.length > 0 ? files[files.length - 1]?.uploadedAt : null;

  function openReportFromHistory(entry) {
    const item = Array.isArray(entry) ? entry[1] || entry[0] : entry;
    if (!item) return;

    const payload = {
      fileName: item.filenames?.[0] || 'Assignment',
      fileType: getFileType(item.filenames?.[0] || '').label,
      fileSize: 0,
      words: (item.textA || '').trim().split(/\s+/).filter(Boolean).length,
      pages: Math.max(1, Math.ceil(((item.textA || '').trim().split(/\s+/).filter(Boolean).length || 1) / 300)),
      analyzedAt: new Date().toISOString(),
      similarity: item.roundedscore || 0,
      matchingSections: (item.filefirstmatches || []).length,
      sources: [{ name: item.filenames?.[1] || 'Matched Source', match: item.roundedscore || 0 }],
      findings: (item.filefirstmatches || []).map((m, idx) => ({
        id: idx + 1,
        text: m.phrase || String(m),
        source: item.filenames?.[1] || 'Matched Source',
      })),
      textAnalysis: item.textA ? [{ text: item.textA, matches: item.filefirstmatches || [] }] : [],
      rawResult: item,
    };

    sessionStorage.setItem('reportData', JSON.stringify(payload));
    navigate('/report');
  }

  return (
    <div className="profile-shell">
      <main className="profile-page">
        <div className="page-heading">
          <h1>My Profile</h1>
          <p>Manage your account and view your assignment activity.</p>
        </div>

        <section className="profile-card">
          <div className="profile-info">
            <div className="avatar" id="avatar">
              {initial}
            </div>
            <div className="profile-text">
              <h2 id="userName">{displayName}</h2>
              <p id="detailName">{displayEmail}</p>
              <div className="status">
                <span className="status-dot" />
                Account Active
              </div>
            </div>
          </div>

          <button type="button" className="btn btn-primary" onClick={() => navigate('/analyze')}>
            New Analysis
          </button>
        </section>

        <section className="stats" aria-label="Account statistics">
          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Uploaded Files</span>
              <div className="stat-icon">↑</div>
            </div>
            <div className="stat-value" id="totalFiles">
              {loading ? '…' : files.length}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Storage Used</span>
              <div className="stat-icon">◫</div>
            </div>
            <div className="stat-value" id="totalSize">
              {loading ? '…' : formatFileSize(totalBytes)}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Analyses</span>
              <div className="stat-icon">✓</div>
            </div>
            <div className="stat-value" id="totalAnalyses">
              {loading ? '…' : analyses.length}
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Last Upload</span>
              <div className="stat-icon">◷</div>
            </div>
            <div className="stat-value" id="lastUpload" style={{ fontSize: '16px' }}>
              {loading ? '…' : formatDate(lastUpload)}
            </div>
          </div>
        </section>

        <section className="content-grid">
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Uploaded Files</div>
                <div className="card-subtitle">Your recently processed assignments</div>
              </div>
              <div className="file-count" id="fileCount">
                {files.length}
              </div>
            </div>

            <div id="fileList" className="file-list">
              {loading ? (
                <div className="empty-state">
                  <h3>Loading files…</h3>
                </div>
              ) : files.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">📄</div>
                  <h3>No uploaded files yet</h3>
                  <p>Upload assignments on the Analyze page to see them here.</p>
                </div>
              ) : (
                files.map((file, idx) => (
                  <div key={`${file.filename}-${idx}`} className="file-item">
                    <div className="file-icon">{getFileType(file.filename).label}</div>
                    <div className="file-info">
                      <div className="file-name">{file.filename || `File ${idx + 1}`}</div>
                      <div className="file-meta">
                        {formatFileSize(file.filesize ?? file.size)} • {file.chunks?.length || 0} chunks
                      </div>
                    </div>
                    <div className="file-date">{formatDate(file.uploadedAt)}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card" id="historySection">
            <div className="card-header">
              <div>
                <div className="card-title">Analysis History</div>
                <div className="card-subtitle">Saved similarity checks</div>
              </div>
              <div className="file-count">{analyses.length}</div>
            </div>

            <div id="reportList" className="file-list">
              {loading ? (
                <div className="empty-state">
                  <h3>Loading history…</h3>
                </div>
              ) : analyses.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">📊</div>
                  <h3>No analyses yet</h3>
                  <p>Run your first check to generate a similarity report.</p>
                </div>
              ) : (
                analyses.map((entry, idx) => {
                  const item = Array.isArray(entry) ? entry[1] || entry[0] : entry;
                  const meta = Array.isArray(entry) ? entry[0] : null;
                  const score = item?.roundedscore ?? 0;
                  const nameA = item?.filenames?.[0] || `Analysis #${idx + 1}`;
                  const nameB = item?.filenames?.[1] || meta?.mode || 'Report';
                  return (
                    <div key={idx} className="file-item">
                      <div className="file-icon">{score}%</div>
                      <div className="file-info">
                        <div className="file-name">
                          {nameA} ↔ {nameB}
                        </div>
                        <div className="file-meta">Mode: {meta?.mode || item?.mode || 'students'}</div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        style={{ padding: '8px 14px', fontSize: '12px' }}
                        onClick={() => openReportFromHistory(entry)}
                      >
                        View Report
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
