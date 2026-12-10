import { useState } from 'react';
import { highlightMatchesInText } from '../utils/plagiarismEngine';

export function TeacherResults({ results = [], teacherName = 'Teacher Reference' }) {
  const [selectedIdx, setSelectedIdx] = useState(0);

  if (!results.length) return null;

  const current = results[selectedIdx] || results[0];
  const avgScore = Math.round(
    results.reduce((sum, r) => sum + (r.roundedscore || 0), 0) / results.length,
  );
  const totalMatches = results.reduce(
    (sum, r) => sum + (r.filesecondmatches?.length || 0),
    0,
  );
  const maxScore = Math.max(...results.map((r) => r.roundedscore || 0));

  return (
    <div className="results-wrap-teacher">
      <div className="document-viewer">
        <div className="doc-header">
          <h2 className="doc-title">
            {current.studentName?.replace(/\.[^/.]+$/, '') || 'Student Document'}
          </h2>
          <div className="doc-meta">
            <span>
              Compared against <b>{teacherName}</b> ({current.roundedscore}% match)
            </span>
          </div>
        </div>
        <div
          className="doc-content"
          dangerouslySetInnerHTML={{
            __html: highlightMatchesInText(current.textB, current.filesecondmatches),
          }}
        />
      </div>

      <div className="sidebar">
        <div className="matched-sources">
          <h3>Student Files</h3>
          <p>Select a student to view matches against the teacher reference.</p>
          <div className="source-list">
            {results.map((item, idx) => (
              <div
                key={`${item.studentName}-${idx}`}
                className={`source-item source-${(idx % 4) + 1}${
                  idx === selectedIdx ? ' active' : ''
                }`}
                onClick={() => setSelectedIdx(idx)}
              >
                <div className="source-icon">{idx + 1}</div>
                <div className="source-info">
                  <div className="source-name" title={item.studentName}>
                    {item.studentName}
                  </div>
                  <div className="source-count">
                    {item.roundedscore}% match · {item.filesecondmatches?.length || 0} sections
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="analysis-summary">
          <h3>Analysis Summary</h3>
          <div className="overall-score">
            <div className="score-value">{avgScore}%</div>
            <div className="score-label">Average Similarity</div>
            <div className="score-bar">
              <div className="score-fill" style={{ width: `${avgScore}%` }} />
            </div>
          </div>
          <div className="summary-stats">
            <div className="stat-row">
              <span className="stat-label">Matching Sections</span>
              <span className="stat-value">{totalMatches}</span>
            </div>
            <div className="stat-row">
              <span className="stat-label">Highest Match</span>
              <span className="stat-value">{maxScore}%</span>
            </div>
            <div className="stat-row">
              <span className="stat-label">Students Compared</span>
              <span className="stat-value">{results.length}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TeacherResults;