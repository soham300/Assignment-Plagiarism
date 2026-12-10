import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DatabaseResults from '../components/DatabaseResults';
import DropZone from '../components/DropZone';
import ModeSelector from '../components/ModeSelector';
import { TeacherResults } from '../components/TeachersResult';
import '../styles/analyze.css';
import { queryDatabaseIndex, saveFileData, saveFileResult } from '../utils/api';
import { getToken } from '../utils/auth';
import { extractText } from '../utils/fileParser';
import {
  buildTheGrams,
  calculateChunkPairSimilarity,
  createChunksLinear,
  getFileType,
  highlightMatchesInText,
  reconstructMatchesFromGrams,
} from '../utils/plagiarismEngine';

const ANIM_STAGES = [
  { label: 'Text Extraction', pct: 18, msg: 'Extracting text from uploaded documents…' },
  { label: 'Text Processing', pct: 36, msg: 'Creating 100-word linear chunks…' },
  { label: 'N-Gram Analysis', pct: 54, msg: 'Generating normalized 4-gram fingerprints…' },
  { label: 'Similarity Comparison', pct: 74, msg: 'Comparing fingerprints against target…' },
  { label: 'Match Detection', pct: 90, msg: 'Reconstructing overlapping phrases…' },
  { label: 'Report Generation', pct: 100, msg: 'Finalizing similarity report…' },
];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export default function AnalyzePage({ showAlert, onOpenAuth }) {
  const [mode, setMode] = useState('student');
  const [files, setFiles] = useState([]);
  const [teacherFile, setTeacherFile] = useState(null);
  const [view, setView] = useState('upload'); // 'upload' | 'animation' | 'results'
  const [stageIndex, setStageIndex] = useState(0);
  const [result, setResult] = useState(null);
  const navigate = useNavigate();

  const canAnalyze =
    mode === 'database'
      ? files.length >= 1
      : mode === 'reference'
      ? Boolean(teacherFile && files.length >= 1)
      : files.length >= 2;

  function handleAddFiles(newFiles) {
    setFiles((prev) => {
      const existing = new Set(prev.map((f) => `${f.name}-${f.size}`));
      const unique = newFiles.filter((f) => !existing.has(`${f.name}-${f.size}`));
      return mode === 'database' ? [newFiles[0]] : [...prev, ...unique];
    });
  }

  function handleRemoveFile(index) {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  function handleAddTeacherFile(newFiles) {
    if (newFiles?.length > 0) {
      setTeacherFile(newFiles[0]);
    }
  }

  function handleRemoveTeacherFile() {
    setTeacherFile(null);
  }

  function handleModeChange(nextMode) {
    setMode(nextMode);
    if (nextMode !== 'reference') {
      setTeacherFile(null);
    }
    if (nextMode === 'database' && files.length > 1) {
      setFiles([files[0]]);
    }
  }

  async function advanceStage(idx) {
    setStageIndex(idx);
    await wait(320);
  }

  async function runAnalysis() {
    if (!getToken()) {
      onOpenAuth?.('login');
      return;
    }
    if (!canAnalyze) return;

    setView('animation');
    setStageIndex(0);

    try {
      // Stage 0: Text extraction for uploaded student/user files
      const extracted = [];
      for (const file of files) {
        const text = await extractText(file);
        extracted.push({ file, text: text || `Content of ${file.name}` });
      }
      await advanceStage(1);

      // Stage 1 & 2: Chunks + 4-grams
      const fileChunks = extracted.map(({ file, text }) => {
        const chunks = createChunksLinear(text, 100).map((chunk) => ({
          ...chunk,
          grams: buildTheGrams(chunk, 4),
        }));
        return { file, text, chunks };
      });
      await advanceStage(2);

      // Save uploaded file metadata to backend (best-effort)
      try {
        await saveFileData(
          fileChunks.map((item) => ({
            filename: item.file.name,
            filesize: item.file.size,
            chunks: item.chunks.map((c) => ({ text: c.text, grams: c.grams })),
          })),
        );
      } catch (err) {
        console.warn('Could not persist filedata:', err);
      }

      if (mode === 'database') {
        await advanceStage(3);
        const target = fileChunks[0];
        const uniqueGrams = Array.from(
          new Set(
            target.chunks.flatMap((c) => c.grams || []).map((g) => g.toLowerCase().trim()),
          ),
        ).filter(Boolean);

        let dbData = { commonChunks: [], gramToArticleIds: {}, topics: [], topicMap: {} };
        try {
          const res = await queryDatabaseIndex(uniqueGrams);
          if (res?.success) dbData = res;
        } catch (err) {
          console.error('Database index error:', err);
        }

        await advanceStage(4);
        const matchedGramSet = new Set(Object.keys(dbData.gramToArticleIds || {}));
        const matchedPhrases = reconstructMatchesFromGrams(target.text, matchedGramSet, 4);
        const score =
          uniqueGrams.length > 0
            ? Math.min(100, Math.round((matchedGramSet.size / uniqueGrams.length) * 100))
            : 0;

        await advanceStage(5);

        const analysisResult = {
          mode: 'database',
          filenames: [target.file.name, 'Reference Corpus'],
          roundedscore: score,
          similarwords: matchedGramSet.size,
          filefirstmatches: matchedPhrases,
          filesecondmatches: [],
          textA: target.text,
          textB: '',
          chunkCountA: target.chunks.length,
          chunkCountB: dbData.topics?.length || 0,
          dbData: { ...dbData, matchedPhrases },
        };

        try {
          await saveFileResult([{ mode: 'database' }, analysisResult]);
        } catch (err) {
          console.warn('Could not save database result:', err);
        }

        persistSessionReport(analysisResult, target.file);
        setResult(analysisResult);
        setView('results');
      } else if (mode === 'reference') {
        // Teacher vs Student batch comparison
        await advanceStage(3);

        const rawTeacherText = await extractText(teacherFile);
        const teacherText = rawTeacherText || `Content of ${teacherFile.name}`;
        const teacherChunks = createChunksLinear(teacherText, 100).map((chunk) => ({
          ...chunk,
          grams: buildTheGrams(chunk, 4),
        }));

        await advanceStage(4);

        const teacherResults = [];
        for (let idx = 0; idx < fileChunks.length; idx++) {
          const studentItem = fileChunks[idx];
          const pair = calculateChunkPairSimilarity(teacherChunks, studentItem.chunks);
          const matchesTeacher = reconstructMatchesFromGrams(teacherText, pair.commonGrams, 4);
          const matchesStudent = reconstructMatchesFromGrams(studentItem.text, pair.commonGrams, 4);
          const roundedScore = Math.min(100, Math.round(pair.similarity));

          teacherResults.push({
            filenames: [teacherFile.name, studentItem.file.name],
            teacherName: teacherFile.name,
            studentName: studentItem.file.name,
            textA: teacherText,
            textB: studentItem.text,
            filefirstmatches: matchesTeacher,
            filesecondmatches: matchesStudent,
            similarwords: pair.commonGrams.size,
            roundedscore: roundedScore,
            studentIndex: idx + 1,
          });
        }

        await advanceStage(5);

        try {
          await saveFileResult([{ mode: 'teachers' }, ...teacherResults]);
        } catch (err) {
          console.warn('Could not save teacher results:', err);
        }

        const primaryStudent = teacherResults[0];
        const analysisResult = {
          mode: 'teachers',
          teacherName: teacherFile.name,
          filenames: [teacherFile.name, primaryStudent.studentName],
          roundedscore: primaryStudent.roundedscore,
          similarwords: primaryStudent.similarwords,
          filefirstmatches: primaryStudent.filefirstmatches,
          filesecondmatches: primaryStudent.filesecondmatches,
          textA: teacherText,
          textB: primaryStudent.textB,
          chunkCountA: teacherChunks.length,
          chunkCountB: fileChunks[0].chunks.length,
          totalFilesAnalyzed: fileChunks.length + 1,
          results: teacherResults,
        };

        persistSessionReport(analysisResult, teacherFile);
        setResult(analysisResult);
        setView('results');
      } else {
        // Student vs Student pairwise comparison
        await advanceStage(3);
        let bestPair = { i: 0, j: 1, similarity: 0, commonGrams: new Set() };

        for (let i = 0; i < fileChunks.length; i++) {
          for (let j = i + 1; j < fileChunks.length; j++) {
            const pair = calculateChunkPairSimilarity(fileChunks[i].chunks, fileChunks[j].chunks);
            if (pair.similarity >= bestPair.similarity) {
              bestPair = { i, j, ...pair };
            }
          }
        }

        await advanceStage(4);
        const itemA = fileChunks[bestPair.i];
        const itemB = fileChunks[bestPair.j];
        const matchesA = reconstructMatchesFromGrams(itemA.text, bestPair.commonGrams, 4);
        const matchesB = reconstructMatchesFromGrams(itemB.text, bestPair.commonGrams, 4);
        const roundedScore = Math.min(100, Math.round(bestPair.similarity));

        await advanceStage(5);

        const analysisResult = {
          mode: 'students',
          filenames: [itemA.file.name, itemB.file.name],
          filefirstmatches: matchesA,
          filesecondmatches: matchesB,
          similarwords: bestPair.commonGrams.size,
          roundedscore: roundedScore,
          textA: itemA.text,
          textB: itemB.text,
          chunkCountA: itemA.chunks.length,
          chunkCountB: itemB.chunks.length,
          totalFilesAnalyzed: fileChunks.length,
        };

        try {
          await saveFileResult([{ mode: 'students' }, analysisResult]);
        } catch (err) {
          console.warn('Could not save student result:', err);
        }

        persistSessionReport(analysisResult, itemA.file);
        setResult(analysisResult);
        setView('results');
      }
    } catch (err) {
      console.error('Analysis failed:', err);
      showAlert?.(err.message || 'Analysis failed. Please try again.', 'error');
      setView('upload');
    }
  }

  function persistSessionReport(res, primaryFile) {
    try {
      const words = (res.textA || '').trim().split(/\s+/).filter(Boolean).length;
      const reportPayload = {
        fileName: res.filenames?.[0] || primaryFile?.name || 'Assignment',
        fileType: getFileType(res.filenames?.[0] || '').label,
        fileSize: primaryFile?.size || 0,
        words,
        pages: Math.max(1, Math.ceil(words / 300)),
        analyzedAt: new Date().toISOString(),
        similarity: res.roundedscore || 0,
        matchingSections: (res.filefirstmatches || []).length,
        sources:
          res.mode === 'database'
            ? (res.dbData?.topics || []).map((t) => ({
                name: typeof t === 'string' ? t : t.title || t.articleId || 'Corpus Source',
                match: res.roundedscore,
              }))
            : res.mode === 'teachers'
            ? (res.results || []).map((r) => ({
                name: r.studentName || 'Student Submission',
                match: r.roundedscore || 0,
              }))
            : [{ name: res.filenames?.[1] || 'Peer Submission', match: res.roundedscore }],
        findings: (res.filefirstmatches || []).map((m, idx) => ({
          id: idx + 1,
          text: m.phrase,
          source: res.filenames?.[1] || 'Matched Source',
        })),
        textAnalysis: res.textA ? [{ text: res.textA, matches: res.filefirstmatches || [] }] : [],
        rawResult: res,
      };
      sessionStorage.setItem('reportData', JSON.stringify(reportPayload));
      sessionStorage.setItem('lastSessionMode', res.mode);
      sessionStorage.setItem('lastSessionResult', JSON.stringify(res));
    } catch (e) {
      console.warn('SessionStorage save failed:', e);
    }
  }

  function handleReset() {
    setFiles([]);
    setTeacherFile(null);
    setResult(null);
    setStageIndex(0);
    setView('upload');
  }

  const currentAnim = ANIM_STAGES[Math.min(stageIndex, ANIM_STAGES.length - 1)];

  return (
    <main className="workspace">
      <div className="container">
        {/* STATE 1 · UPLOAD */}
        {view === 'upload' && (
          <section className="ws-view active" id="viewUpload" aria-label="Upload assignments">
            <ModeSelector mode={mode} onChange={handleModeChange} />

            {mode === 'reference' ? (
              <div className="upload-layout dual">
                <DropZone
                  chip="S"
                  label="Student Files"
                  files={files}
                  filesBelow={true}
                  onAddFiles={handleAddFiles}
                  onRemoveFile={handleRemoveFile}
                  multiple={true}
                />
                <DropZone
                  chip="R"
                  label="Teacher Reference Answer"
                  filesBelow={true}
                  files={teacherFile ? [teacherFile] : []}
                  onAddFiles={handleAddTeacherFile}
                  onRemoveFile={handleRemoveTeacherFile}
                  multiple={false}
                />
              </div>
            ) : (
              <DropZone
                chip={mode === 'database' ? 'UF' : 'S1'}
                label={mode === 'database' ? 'User File' : 'Student Files'}
                files={files}
                onAddFiles={handleAddFiles}
                onRemoveFile={handleRemoveFile}
                multiple={mode !== 'database'}
              />
            )}

            <div className="analyze-bar">
              <div className="analyze-summary">
                <span className="as-icon">
                  <svg className="ic">
                    <use href="#i-info" />
                  </svg>
                </span>
                <span id="summaryText">
                  {mode === 'database' && (
                    <>
                      Upload <b>one assignment file</b> to check it against the reference database.
                    </>
                  )}
                  {mode === 'student' && (
                    <>
                      Upload <b>two or more student files</b> to compare them against each other.
                    </>
                  )}
                  {mode === 'reference' && (
                    <>
                      Upload <b>one or more student files</b> and the <b>teacher reference</b> to compare.
                    </>
                  )}
                </span>
              </div>

              <button
                type="button"
                className="analyze-btn"
                id="analyzeBtn"
                disabled={!canAnalyze}
                aria-disabled={!canAnalyze}
                onClick={runAnalysis}
              >
                <svg className="ic">
                  <use href="#i-zap" />
                </svg>
                <span>Analyze Assignment</span>
                <svg className="ic arrow">
                  <use href="#i-arrow-r" />
                </svg>
              </button>
            </div>
          </section>
        )}

        {/* STATE 2 · ANIMATION */}
        {view === 'animation' && (
          <section className="ws-view active" id="viewAnimation" aria-label="Analysis in progress">
            <div className="anim-wrap">
              <div className="anim-head">
                <h3 id="animTitle">
                  {mode === 'database'
                    ? `Checking ${files[0]?.name || 'file'} against database…`
                    : mode === 'reference'
                    ? `Comparing ${files.length} student(s) with teacher reference…`
                    : 'Comparing assignments…'}
                </h3>
                <span className="anim-status" id="animStatus">
                  <i className="dot" />
                  <span id="animStatusText">Running</span>
                </span>
              </div>

              <div className="anim-stage p-comparing p-scanning" id="aStage">
                <i className="scan-beam" />
                <div className="a-engine active" id="aEngine">
                  <div className="ae-icon">
                    <svg className="ic">
                      <use href="#i-scan" />
                    </svg>
                  </div>
                  <div className="ae-title">Analysis Engine</div>
                  <div className="ae-status" id="aeStatus">
                    {currentAnim.msg}
                  </div>
                  <div className="ae-stages">
                    {ANIM_STAGES.map((st, idx) => (
                      <div key={st.label} className={`ae-stage${idx <= stageIndex ? ' active' : ''}`}>
                        <i className="stage-dot" />
                        {st.label}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="anim-progress">
                <div className="prog-row">
                  <div className="prog-bar">
                    <div className="prog-fill" id="progFill" style={{ width: `${currentAnim.pct}%` }} />
                  </div>
                  <div className="prog-pct" id="progPct">
                    {currentAnim.pct}%
                  </div>
                </div>
                <div className="prog-msg" id="progMsg">
                  {currentAnim.msg}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* STATE 3 · RESULTS */}
        {view === 'results' && result && (
          <section className="ws-view active" id="viewResults" aria-label="Analysis results">
            <div className="results-wrap">
              {result.mode === 'teachers' ? (
                <TeacherResults
                  results={result.results}
                  teacherName={result.teacherName}
                />
              ) : (
                <>
                  <div className="res-top">
                    <div className="res-score">
                      <div>
                        <div className="big" id="resSimilarity">
                          {result.roundedscore}%
                        </div>
                        <div className="lbl">Overall Similarity</div>
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="pair" id="resPair">
                          <span className="file" id="pairLeft">
                            {result.filenames?.[0] || '—'}
                          </span>
                          <span className="arrow">↔</span>
                          <span className="file" id="pairRight">
                            {result.filenames?.[1] || '—'}
                          </span>
                        </div>
                        <div className="lbl" id="pairSub" style={{ marginTop: '6px' }}>
                          {result.mode === 'database'
                            ? 'Corpus database comparison'
                            : 'Highest similarity pair'}
                        </div>
                      </div>
                    </div>

                    <div className="res-metrics">
                      <div className="metric">
                        <b id="mFiles">{result.totalFilesAnalyzed || files.length}</b>
                        <span>Files Analyzed</span>
                      </div>
                      <div className="metric">
                        <b id="mMatching">{result.filefirstmatches?.length || 0}</b>
                        <span>Matching Sections</span>
                      </div>
                      <div className="metric">
                        <b id="mDifferent">
                          {Math.max(
                            0,
                            (result.chunkCountA || 0) - (result.filefirstmatches?.length || 0),
                          )}
                        </b>
                        <span>Different Sections</span>
                      </div>
                      <div className="metric">
                        <b id="mPhrases">{result.similarwords || 0}</b>
                        <span>Matching 4-Grams</span>
                      </div>
                    </div>
                  </div>

                  <div className="compare-panels" id="comparePanels">
                    <div className="panel panel-a">
                      <div className="panel-head">
                        <span className="p-chip" id="panelAChip">
                          A
                        </span>
                        <b id="panelAName">{result.filenames?.[0]}</b>
                        <span className="p-fmt" id="panelAFmt">
                          {getFileType(result.filenames?.[0]).label}
                        </span>
                      </div>
                      <div
                        className="panel-body"
                        id="panelABody"
                        dangerouslySetInnerHTML={{
                          __html: highlightMatchesInText(result.textA, result.filefirstmatches),
                        }}
                      />
                      <div className="legend">
                        <span>
                          <i className="lg-match" />
                          Matching
                        </span>
                        <span>
                          <i className="lg-diff" />
                          Different
                        </span>
                        <span>
                          <i className="lg-unique" />
                          Unique
                        </span>
                      </div>
                    </div>

                    {result.mode !== 'database' && (
                      <div className="panel panel-b" id="panelB">
                        <div className="panel-head">
                          <span className="p-chip" id="panelBChip">
                            B
                          </span>
                          <b id="panelBName">{result.filenames?.[1]}</b>
                          <span className="p-fmt" id="panelBFmt">
                            {getFileType(result.filenames?.[1]).label}
                          </span>
                        </div>
                        <div
                          className="panel-body"
                          id="panelBBody"
                          dangerouslySetInnerHTML={{
                            __html: highlightMatchesInText(result.textB, result.filesecondmatches),
                          }}
                        />
                        <div className="legend">
                          <span>
                            <i className="lg-match" />
                            Matching
                          </span>
                          <span>
                            <i className="lg-diff" />
                            Different
                          </span>
                          <span>
                            <i className="lg-unique" />
                            Unique
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {result.mode === 'database' ? (
                    <DatabaseResults dbResult={result.dbData} />
                  ) : (
                    <div id="detailsArea">
                      <div className="res-details" id="resDetails">
                        <div className="detail-card diffs">
                          <h5>
                            <svg className="ic">
                              <use href="#i-target" />
                            </svg>
                            Summary
                          </h5>
                          <ul id="diffList">
                            <li>Similarity Score: {result.roundedscore}%</li>
                            <li>Common 4-Gram Fingerprints: {result.similarwords}</li>
                            <li>
                              Chunks Compared: {result.chunkCountA} vs {result.chunkCountB}
                            </li>
                          </ul>
                        </div>
                        <div className="detail-card matches">
                          <h5>
                            <svg className="ic">
                              <use href="#i-check" />
                            </svg>
                            Matching Content ({result.filefirstmatches?.length || 0})
                          </h5>
                          <ul id="matchList">
                            {(result.filefirstmatches || []).length === 0 ? (
                              <li>No matching phrases detected between these submissions.</li>
                            ) : (
                              result.filefirstmatches.slice(0, 12).map((m, idx) => (
                                <li key={idx}>&ldquo;{m.phrase}&rdquo;</li>
                              ))
                            )}
                          </ul>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="res-actions">
                <button
                  type="button"
                  id="newAnalysisBtn"
                  className="btn btn-primary res-action-btn"
                  onClick={handleReset}
                >
                  <svg className="ic">
                    <use href="#i-refresh" />
                  </svg>
                  <span>New Analysis</span>
                </button>

                <button
                  type="button"
                  className="btn btn-ghost res-action-btn"
                  onClick={() => navigate('/report')}
                >
                  <svg className="ic">
                    <use href="#i-file" />
                  </svg>
                  <span>Detailed Report</span>
                </button>

                <button
                  type="button"
                  id="backToDashBtn"
                  className="btn btn-ghost res-action-btn"
                  onClick={() => navigate('/profile')}
                >
                  <svg className="ic">
                    <use href="#i-users" />
                  </svg>
                  <span>Profile &amp; History</span>
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}