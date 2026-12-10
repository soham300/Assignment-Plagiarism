import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/profile.css';
import { formatFileSize, highlightMatchesInText } from '../utils/plagiarismEngine';

export default function DetailedReportPage() {
  const navigate = useNavigate();

  const report = useMemo(() => {
    try {
      const raw = sessionStorage.getItem('reportData');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  if (!report) {
    return (
      <div className="profile-shell">
        <main className="profile-page">
          <section className="profile-card" style={{ maxWidth: '580px', margin: '40px auto' }}>
            <div className="profile-text">
              <h2>No Report Available</h2>
              <p>Run an assignment analysis first or open a past report from your Profile History.</p>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary" onClick={() => navigate('/analyze')}>
                  Analyze Assignment
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => navigate('/profile')}>
                  Go to Profile
                </button>
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  const primaryBlock = report.textAnalysis?.[0];

  return (
    <div className="profile-shell">
      <main className="profile-page">
        <div className="page-heading">
          <h1>Detailed Similarity Report</h1>
          <p>Evidence-backed similarity breakdown and matched phrase inspection.</p>
        </div>

        <section className="profile-card">
          <div className="profile-info">
            <div className="avatar">{report.similarity ?? 0}%</div>
            <div className="profile-text">
              <h2>{report.fileName || 'Detailed Similarity Report'}</h2>
              <p>
                {report.fileType || 'Document'} • {formatFileSize(report.fileSize)} •{' '}
                {report.words || 0} words • Analyzed{' '}
                {report.analyzedAt ? new Date(report.analyzedAt).toLocaleString() : 'recently'}
              </p>
              <div className="status">
                <span className="status-dot" />
                Report Ready
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-ghost" onClick={() => window.print()}>
              Print / Save PDF
            </button>
            <button type="button" className="btn btn-primary" onClick={() => navigate('/analyze')}>
              New Analysis
            </button>
          </div>
        </section>

        <section className="stats" aria-label="Report summary">
          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Overall Similarity</span>
              <div className="stat-icon">%</div>
            </div>
            <div className="stat-value">{report.similarity ?? 0}%</div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Matching Sections</span>
              <div className="stat-icon">≡</div>
            </div>
            <div className="stat-value">{report.matchingSections ?? 0}</div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Matched Sources</span>
              <div className="stat-icon">◫</div>
            </div>
            <div className="stat-value">{report.sources?.length ?? 0}</div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <span className="stat-label">Estimated Pages</span>
              <div className="stat-icon">📄</div>
            </div>
            <div className="stat-value">{report.pages ?? 1}</div>
          </div>
        </section>

        <section className="content-grid">
          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Matched Sources</div>
                <div className="card-subtitle">Documents or corpus topics with overlap</div>
              </div>
              <div className="file-count">{report.sources?.length || 0}</div>
            </div>
            <div className="file-list">
              {!report.sources?.length ? (
                <div className="empty-state">
                  <h3>No matching sources recorded</h3>
                </div>
              ) : (
                report.sources.map((src, idx) => (
                  <div key={idx} className="file-item">
                    <div className="file-icon">{src.match ?? report.similarity ?? 0}%</div>
                    <div className="file-info">
                      <div className="file-name">{src.name || `Source ${idx + 1}`}</div>
                      <div className="file-meta">Matched similarity source</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <div className="card-title">Matching Phrases</div>
                <div className="card-subtitle">Flagged overlapping sequences</div>
              </div>
              <div className="file-count">{report.findings?.length || 0}</div>
            </div>
            <div className="file-list">
              {!report.findings?.length ? (
                <div className="empty-state">
                  <h3>No matching phrases flagged</h3>
                </div>
              ) : (
                report.findings.slice(0, 15).map((f, idx) => (
                  <div key={f.id || idx} className="file-item">
                    <div className="file-info">
                      <div className="file-name">&ldquo;{f.text}&rdquo;</div>
                      <div className="file-meta">Source: {f.source}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {primaryBlock?.text && (
          <section className="card" style={{ marginTop: '24px' }}>
            <div className="card-header">
              <div>
                <div className="card-title">Highlighted Document Text</div>
                <div className="card-subtitle">Matched segments highlighted inline</div>
              </div>
            </div>
            <div
              className="details"
              style={{ lineHeight: 1.8 }}
              dangerouslySetInnerHTML={{
                __html: highlightMatchesInText(primaryBlock.text, primaryBlock.matches || []),
              }}
            />
          </section>
        )}
      </main>
    </div>
  );
}
