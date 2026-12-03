import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Navbar } from "../components/Navbar";
import { Icon } from "../components/Icons";
import { useAuth } from "../context/AuthContext";
import { useNotification } from "../context/NotificationContext";
import { api } from "../services/api";
import { extractTextWithMeta, processEntry } from "../utils/documentParser";
import {
  buildChunkedDoc,
  buildExcludedGramSet,
  buildHighlightedParagraphsFromGrams,
  buildHighlightedParagraphsFromMatches,
  compareChunksJaccard,
  preprocessTextForComparison,
  reconstructMatchesFromGrams,
} from "../utils/plagiarism";
import {
  buildDetailedReportPayload,
  computeTeacherBatchMetrics,
  countWords,
  DEFAULT_RISK_THRESHOLDS,
  exportTeacherResultsCsv,
  formatShortFileSize,
  getFileType,
  getRiskMeta,
  normalizeRiskThresholds,
  safeSessionStorageSet,
} from "../utils/formatters";
import "../styles/checkAssign.css";

const STAGE_LABELS = [
  "Text Extraction",
  "Text Processing",
  "N-Gram Analysis",
  "Similarity Comparison",
  "Match Detection",
  "Report Generation",
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function AnimatedPercent({ target }) {
  const [val, setVal] = useState(0);

  useEffect(() => {
    const cleanTarget = Math.max(0, Math.min(100, Math.round(Number(target) || 0)));
    if (cleanTarget === 0) {
      setVal(0);
      return;
    }
    let current = 0;
    const inc = Math.max(1, Math.ceil(cleanTarget / 30));
    const timer = setInterval(() => {
      current += inc;
      if (current >= cleanTarget) {
        current = cleanTarget;
        clearInterval(timer);
      }
      setVal(current);
    }, 25);
    return () => clearInterval(timer);
  }, [target]);

  return <>{val}%</>;
}

function FileRow({ file, onRemove }) {
  const type = getFileType(file.name);
  const ext = file.name?.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] || "txt";

  const handlePreview = () => {
    try {
      const fileURL = URL.createObjectURL(file);
      window.open(fileURL, "_blank", "noopener,noreferrer");
    } catch (err) {
      console.error("Preview error:", err);
    }
  };

  return (
    <div className="file-row" onClick={handlePreview}>
      <span className={`f-icon ${type.className}`}>
        <Icon name="file" />
      </span>
      <div className="f-info">
        <div className="f-name" title={file.name}>
          {file.name}
        </div>
        <div className="f-meta">
          {ext.toUpperCase()} • {formatShortFileSize(file.size)}
        </div>
      </div>
      <button
        type="button"
        className="f-remove"
        aria-label={`Remove ${file.name}`}
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
      >
        <Icon name="x" />
      </button>
    </div>
  );
}

function PasteTextPanel({ titlePlaceholder, submitLabel, onSubmitText }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const wordCount = useMemo(() => countWords(body), [body]);

  const handleAdd = () => {
    const cleanBody = body.trim();
    if (!cleanBody) return;
    const rawName = (title.trim() || titlePlaceholder || "pasted_text").replace(/[^\w.-]+/g, "_");
    const filename = rawName.toLowerCase().endsWith(".txt") ? rawName : `${rawName}.txt`;
    const virtualFile = new File([cleanBody], filename, { type: "text/plain" });
    onSubmitText(virtualFile);
    setTitle("");
    setBody("");
  };

  return (
    <div className="paste-panel">
      <input
        type="text"
        className="paste-title-input"
        placeholder={`Title (e.g. ${titlePlaceholder})`}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <textarea
        className="paste-textarea"
        placeholder="Paste assignment text here..."
        rows={6}
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <div className="paste-footer">
        <span className="paste-words">{wordCount} words</span>
        <button
          type="button"
          className="btn btn-sm btn-primary"
          disabled={wordCount === 0}
          onClick={handleAdd}
        >
          {submitLabel}
        </button>
      </div>
    </div>
  );
}

function HighlightedDocument({ paragraphs, markRefs, activeMatchIdx }) {
  return (
    <>
      {paragraphs.map((para, pIdx) => (
        <p key={pIdx}>
          {para.map((seg, sIdx) =>
            seg.isMatch ? (
              <mark
                key={sIdx}
                ref={(el) => {
                  if (el && typeof seg.matchIdx === "number") {
                    markRefs.current[seg.matchIdx] = el;
                  }
                }}
                className={`hl match${seg.matchIdx === activeMatchIdx ? " focused" : ""}`}
              >
                {seg.text}
              </mark>
            ) : (
              <span key={sIdx}>{seg.text}</span>
            )
          )}
        </p>
      ))}
    </>
  );
}

export function CheckAssignPage() {
  const { isAuthenticated, token, openAuthModal } = useAuth();
  const { showToast, showCustomAlert } = useNotification();
  const location = useLocation();
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1=Upload, 2=Animation, 3=Results
  const [mode, setMode] = useState("student"); // "student" | "reference"

  const [studentFiles, setStudentFiles] = useState([]);
  const [refStudentFiles, setRefStudentFiles] = useState([]);
  const [refTeacherFile, setRefTeacherFile] = useState(null);

  const [dragLeft, setDragLeft] = useState(false);
  const [dragRight, setDragRight] = useState(false);
  const [leftInputMode, setLeftInputMode] = useState("upload"); // "upload" | "paste"
  const [rightInputMode, setRightInputMode] = useState("upload"); // "upload" | "paste"
  const [extractionWarnings, setExtractionWarnings] = useState([]);
  const [isRunning, setIsRunning] = useState(false);

  // Analysis sensitivity, exclusions & custom risk thresholds
  const [showOptions, setShowOptions] = useState(false);
  const [gramSize, setGramSize] = useState(4); // 3 | 4 | 6
  const [useOverlap, setUseOverlap] = useState(false);
  const [ignoreQuotes, setIgnoreQuotes] = useState(false);
  const [ignoreBibliography, setIgnoreBibliography] = useState(false);
  const [templateFile, setTemplateFile] = useState(null);
  const [thresholds, setThresholds] = useState({ ...DEFAULT_RISK_THRESHOLDS });
  const [sessionThresholds, setSessionThresholds] = useState({ ...DEFAULT_RISK_THRESHOLDS });

  // Saved Repository Vault & Teacher Reference Library
  const [checkVault, setCheckVault] = useState(false);
  const [vaultMatches, setVaultMatches] = useState([]);
  const [vaultCheckedCount, setVaultCheckedCount] = useState(0);
  const [savedRefs, setSavedRefs] = useState([]);
  const [refSaveTitle, setRefSaveTitle] = useState("");
  const [savingRef, setSavingRef] = useState(false);

  // Animation view state
  const [animTitle, setAnimTitle] = useState("Comparing assignments…");
  const [animStatusText, setAnimStatusText] = useState("Running");
  const [animDone, setAnimDone] = useState(false);
  const [aeStatus, setAeStatus] = useState("Waiting…");
  const [progPct, setProgPct] = useState(0);
  const [progMsg, setProgMsg] = useState("Waiting to start…");
  const [stageStates, setStageStates] = useState(STAGE_LABELS.map(() => "idle"));
  const [animDocs, setAnimDocs] = useState([]);
  const [animDocLinesLit, setAnimDocLinesLit] = useState(0);

  // Results state
  const [resultMode, setResultMode] = useState("students"); // "students" | "teachers"
  const [studentPairs, setStudentPairs] = useState([]);
  const [activePairIdx, setActivePairIdx] = useState(0);
  const [teacherResults, setTeacherResults] = useState([]);
  const [activeTeacherIdx, setActiveTeacherIdx] = useState(0);
  const [sessionId, setSessionId] = useState(null);

  // Phrase Inspector state
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const [syncScroll, setSyncScroll] = useState(true);

  const leftInputRef = useRef(null);
  const rightInputRef = useRef(null);
  const templateInputRef = useRef(null);
  const animStageRef = useRef(null);
  const animDocRefs = useRef([]);
  const animLineRefs = useRef([]);
  const panelABodyRef = useRef(null);
  const panelBBodyRef = useRef(null);
  const markARefs = useRef([]);
  const markBRefs = useRef([]);
  const isSyncingRef = useRef(false);
  const cancelledRef = useRef(false);

  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  // Load saved teacher reference library
  useEffect(() => {
    let active = true;
    async function loadRefs() {
      if (isAuthenticated && token) {
        try {
          const list = await api.getReferences();
          if (active) setSavedRefs(list);
          return;
        } catch {
          // fall back to local cache
        }
      }
      try {
        const local = JSON.parse(localStorage.getItem("assigncheck_saved_refs") || "[]");
        if (active && Array.isArray(local)) setSavedRefs(local);
      } catch {
        // ignore
      }
    }
    loadRefs();
    return () => {
      active = false;
    };
  }, [isAuthenticated, token]);

  // Load passed history session or sessionStorage on mount
  useEffect(() => {
    const incomingSession = location.state?.session;
    if (incomingSession) {
      setSessionId(incomingSession.sessionId || null);
      if (incomingSession.mode === "teachers") {
        setResultMode("teachers");
        setTeacherResults(incomingSession.items || []);
        setActiveTeacherIdx(0);
      } else {
        setResultMode("students");
        setStudentPairs(incomingSession.items || []);
        setActivePairIdx(0);
      }
      setStep(3);
      return;
    }

    const savedMode = sessionStorage.getItem("lastSessionMode");
    const savedResult = sessionStorage.getItem("lastSessionResult");
    if (savedMode && savedResult) {
      try {
        const parsed = JSON.parse(savedResult);
        if (savedMode === "teachers" && Array.isArray(parsed) && parsed.length > 0) {
          setResultMode("teachers");
          setTeacherResults(parsed);
          setActiveTeacherIdx(0);
          setStep(3);
        } else if (savedMode === "students") {
          const pairs = Array.isArray(parsed) ? parsed : [parsed];
          if (pairs.length > 0) {
            setResultMode("students");
            setStudentPairs(pairs);
            setActivePairIdx(0);
            setStep(3);
          }
        }
      } catch (err) {
        console.error("Failed to restore last session:", err);
      }
    }
  }, [location.state]);

  // Compute SVG connection lines for Step 2 animation stage
  useEffect(() => {
    if (step !== 2 || animDocs.length === 0) return;

    const updateConnections = () => {
      const stage = animStageRef.current;
      if (!stage) return;
      const stageRect = stage.getBoundingClientRect();
      if (!stageRect.width || !stageRect.height) return;

      animDocRefs.current.forEach((docEl, i) => {
        const lineEl = animLineRefs.current[i];
        if (!docEl || !lineEl) return;
        const rect = docEl.getBoundingClientRect();
        const docLeft = ((rect.left - stageRect.left) / stageRect.width) * 100;
        const docTop = ((rect.top - stageRect.top) / stageRect.height) * 100;
        const docRight = docLeft + (rect.width / stageRect.width) * 100;
        const docBottom = docTop + (rect.height / stageRect.height) * 100;

        lineEl.setAttribute("x1", docLeft < 50 ? docRight : docLeft);
        lineEl.setAttribute("y1", docTop < 50 ? docBottom : docTop);
        lineEl.setAttribute("x2", 50);
        lineEl.setAttribute("y2", 50);
      });
    };

    const t = setTimeout(updateConnections, 60);
    window.addEventListener("resize", updateConnections);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", updateConnections);
    };
  }, [step, animDocs]);

  const canAnalyze = useMemo(() => {
    if (isRunning) return false;
    if (mode === "student") return studentFiles.length >= 2;
    return Boolean(refTeacherFile && refStudentFiles.length >= 1);
  }, [isRunning, mode, studentFiles.length, refTeacherFile, refStudentFiles.length]);

  const handleModeChange = (nextMode) => {
    if (isRunning) return;
    setMode(nextMode);
    setStudentFiles([]);
    setRefStudentFiles([]);
    setRefTeacherFile(null);
  };

  const addIncomingFiles = (files, isRightZone = false) => {
    if (!files || files.length === 0) return;
    if (mode === "student") {
      if (!isRightZone) {
        setStudentFiles((prev) => [...prev, ...files]);
      }
    } else if (isRightZone) {
      setRefTeacherFile(files[0]);
    } else {
      setRefStudentFiles((prev) => [...prev, ...files]);
    }
  };

  const handleDrop = async (e, isRightZone) => {
    e.preventDefault();
    e.stopPropagation();
    if (isRightZone) setDragRight(false);
    else setDragLeft(false);

    const items = e.dataTransfer?.items;
    const collected = [];
    if (items && items.length > 0) {
      for (let i = 0; i < items.length; i++) {
        const entry = items[i].webkitGetAsEntry ? items[i].webkitGetAsEntry() : null;
        if (entry) {
          await processEntry(entry, collected);
        } else {
          const f = items[i].getAsFile();
          if (f) collected.push(f);
        }
      }
    } else if (e.dataTransfer?.files) {
      collected.push(...Array.from(e.dataTransfer.files));
    }

    addIncomingFiles(collected, isRightZone);
  };

  const prepareAnimDocs = (files) => {
    const num = files.length;
    let positions = [];
    if (num === 2) {
      positions = [
        { top: "35%", left: "10%" },
        { top: "35%", right: "10%" },
      ];
    } else if (num === 3) {
      positions = [
        { top: "15%", left: "10%" },
        { top: "15%", right: "10%" },
        { top: "65%", left: "35%" },
      ];
    } else {
      positions = [
        { top: "10%", left: "8%" },
        { top: "60%", left: "8%" },
        { top: "10%", right: "8%" },
        { top: "60%", right: "8%" },
      ];
    }

    return files.slice(0, 4).map((f, idx) => {
      const fileName = typeof f === "string" ? f : f.name;
      const ft = getFileType(fileName);
      return {
        pos: positions[idx],
        label:
          mode === "reference" && idx === 0
            ? "Teacher Ref"
            : idx === 0
            ? "Student A"
            : idx === 1
            ? "Student B"
            : idx === 2
            ? "Student C"
            : `File ${idx + 1}`,
        chip: mode === "reference" && idx === 0 ? "R" : `S${idx + 1}`,
        displayName: fileName.length > 20 ? `${fileName.substring(0, 18)}...` : fileName,
        color: ft.color,
      };
    });
  };

  const extractSafeFile = async (file, warningsBag) => {
    try {
      const { text, warning } = await extractTextWithMeta(file);
      if (warning) warningsBag.push(warning);
      return text;
    } catch {
      try {
        return await file.text();
      } catch {
        warningsBag.push(`${file.name}: Could not read file text.`);
        return `Content of ${file.name}`;
      }
    }
  };

  const runAnalysis = async () => {
    if (!canAnalyze) return;
    setIsRunning(true);
    setAnimDone(false);
    setAnimStatusText("Running");
    setStageStates(STAGE_LABELS.map(() => "idle"));
    setAnimDocLinesLit(0);
    setProgPct(0);
    setExtractionWarnings([]);
    setStep(2);
    window.scrollTo(0, 0);

    const warningsBag = [];
    const safeGramSize = Number(gramSize) || 4;
    const overlapWords = useOverlap ? 25 : 0;
    const safeThresholds = normalizeRiskThresholds(thresholds);
    const prepOptions = { ignoreQuotes, ignoreBibliography };

    let excludedGramsSet = null;
    if (templateFile) {
      const templateRaw = await extractSafeFile(templateFile, warningsBag);
      const templateClean = preprocessTextForComparison(templateRaw, prepOptions);
      excludedGramsSet = buildExcludedGramSet(templateClean, safeGramSize);
    }

    const buildChunksForDoc = (rawText) => {
      const processed = preprocessTextForComparison(rawText, prepOptions);
      return buildChunkedDoc(processed, 100, safeGramSize, overlapWords);
    };

    const buildComparisonRecord = (nameA, textA, chunksA, nameB, textB, chunksB, extraFields = {}) => {
      const { score, commonGrams, chunkScores } = compareChunksJaccard(
        chunksA,
        chunksB,
        excludedGramsSet
      );
      const roundedscore = Math.min(100, Math.max(0, Math.round(score)));
      const { matchesA, matchesB } = reconstructMatchesFromGrams(
        textA,
        textB,
        commonGrams,
        safeGramSize
      );
      return {
        filenames: [nameA, nameB],
        filefirstmatches: matchesA,
        filesecondmatches: matchesB,
        commonGramsSet: Array.from(commonGrams),
        similarwords: commonGrams.size,
        roundedscore,
        chunkScores,
        gramSize: safeGramSize,
        overlapWords,
        thresholds: safeThresholds,
        textA,
        textB,
        chunkCountA: chunksA.length,
        chunkCountB: chunksB.length,
        analyzedAt: new Date().toISOString(),
        ...extraFields,
      };
    };

    const runVaultComparison = async (currentDocs, warningsList) => {
      if (!checkVault || !token) {
        setVaultMatches([]);
        setVaultCheckedCount(0);
        return;
      }
      try {
        const vaultDoc = await api.getFileData();
        const rawFiles = Array.isArray(vaultDoc?.filedetails) ? vaultDoc.filedetails : [];
        const currentNames = new Set(currentDocs.map((d) => d.name));
        const uniqueMap = new Map();
        for (let idx = rawFiles.length - 1; idx >= 0; idx--) {
          const f = rawFiles[idx];
          if (!f?.filename || currentNames.has(f.filename) || uniqueMap.has(f.filename)) continue;
          const text = Array.isArray(f.chunks)
            ? f.chunks.map((c) => c.text || "").join(" ").trim()
            : "";
          if (!text) continue;
          uniqueMap.set(f.filename, {
            filename: f.filename,
            uploadedAt: f.uploadedAt || null,
            text,
            chunks: buildChunksForDoc(text),
          });
          if (uniqueMap.size >= 40) break;
        }
        const vaultList = Array.from(uniqueMap.values());
        setVaultCheckedCount(vaultList.length);

        const hits = [];
        currentDocs.forEach((curr) => {
          vaultList.forEach((prev) => {
            const { score, commonGrams, chunkScores } = compareChunksJaccard(
              prev.chunks,
              curr.chunks,
              excludedGramsSet
            );
            const rounded = Math.min(100, Math.max(0, Math.round(score)));
            if (rounded >= 10) {
              const { matchesA, matchesB } = reconstructMatchesFromGrams(
                prev.text,
                curr.content,
                commonGrams,
                safeGramSize
              );
              hits.push({
                filenames: [prev.filename, curr.name],
                vaultFilename: prev.filename,
                currentFilename: curr.name,
                uploadedAt: prev.uploadedAt,
                roundedscore: rounded,
                similarwords: commonGrams.size,
                commonGramsSet: Array.from(commonGrams),
                filefirstmatches: matchesA,
                filesecondmatches: matchesB,
                chunkScores,
                gramSize: safeGramSize,
                textA: prev.text,
                textB: curr.content,
                chunkCountA: prev.chunks.length,
                chunkCountB: curr.chunks.length,
                analyzedAt: new Date().toISOString(),
              });
            }
          });
        });

        hits.sort((a, b) => b.roundedscore - a.roundedscore);
        setVaultMatches(hits.slice(0, 12));
      } catch (err) {
        warningsList.push("Saved repository check could not load past files.");
        console.warn("Vault comparison error:", err);
      }
    };

    try {
      if (mode === "student") {
        setAnimTitle(`Comparing ${studentFiles.length} assignments…`);
        setAnimDocs(prepareAnimDocs(studentFiles));

        const stageNames = [
          "Reading assignments...",
          "Extracting text...",
          `Creating chunks (${overlapWords ? "overlapping" : "100w linear"})...`,
          `Generating ${safeGramSize}-grams...`,
          "Comparing sections (Jaccard similarity)...",
          "Detecting matching content...",
        ];
        const progressValues = [15, 32, 50, 68, 86, 100];

        // Extract and chunk all student files
        setProgPct(progressValues[0]);
        setProgMsg(stageNames[0]);
        setAeStatus(stageNames[0]);
        setStageStates((prev) => prev.map((_, i) => (i === 0 ? "active" : "idle")));

        const parsedDocs = [];
        const filedetails = [];

        for (let i = 0; i < studentFiles.length; i++) {
          const file = studentFiles[i];
          const content = await extractSafeFile(file, warningsBag);
          const chunks = buildChunksForDoc(content);

          parsedDocs.push({ file, content, chunks });
          filedetails.push({ filename: file.name, filesize: file.size, chunks });
        }

        if (warningsBag.length > 0) {
          setExtractionWarnings([...warningsBag]);
          showToast(warningsBag[0]);
        }

        await runVaultComparison(
          parsedDocs.map((d) => ({ name: d.file.name, content: d.content, chunks: d.chunks })),
          warningsBag
        );

        if (token) {
          api.saveFileData(filedetails).catch((err) => {
            console.warn("Could not save filedata:", err.message);
          });
        }

        for (let s = 1; s < STAGE_LABELS.length; s++) {
          if (cancelledRef.current) return;
          setProgPct(progressValues[s]);
          setProgMsg(stageNames[s]);
          setAeStatus(stageNames[s]);
          setStageStates((prev) =>
            prev.map((_, idx) => (idx < s ? "done" : idx === s ? "active" : "idle"))
          );
          if (s >= 3) setAnimDocLinesLit(s - 2);
          await wait(520);
        }

        // Compute pairwise comparisons
        const pairs = [];
        for (let i = 0; i < parsedDocs.length; i++) {
          for (let j = i + 1; j < parsedDocs.length; j++) {
            const docA = parsedDocs[i];
            const docB = parsedDocs[j];
            pairs.push(
              buildComparisonRecord(
                docA.file.name,
                docA.content,
                docA.chunks,
                docB.file.name,
                docB.content,
                docB.chunks,
                { fileSize: docB.file.size }
              )
            );
          }
        }

        pairs.sort((a, b) => b.roundedscore - a.roundedscore);

        setStageStates(STAGE_LABELS.map(() => "done"));
        setAnimDone(true);
        setAnimStatusText("Complete");
        setAeStatus("Analysis complete");

        const nextSessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        setSessionId(nextSessionId);
        if (token && pairs.length > 0) {
          api
            .saveFileResult([
              {
                mode: "students",
                sessionId: nextSessionId,
                createdAt: new Date().toISOString(),
                gramSize: safeGramSize,
                thresholds: safeThresholds,
              },
              pairs[0],
            ])
            .catch((err) => console.warn("Failed to save result:", err.message));
        }

        sessionStorage.setItem("lastSessionMode", "students");
        safeSessionStorageSet("lastSessionResult", pairs);

        await wait(550);
        if (cancelledRef.current) return;
        setSessionThresholds(safeThresholds);
        setResultMode("students");
        setStudentPairs(pairs);
        setActivePairIdx(0);
        setActiveMatchIdx(0);
        setStep(3);
      } else {
        setAnimTitle(`Comparing ${refStudentFiles.length} student(s) with teacher reference…`);
        setAnimDocs(prepareAnimDocs([refTeacherFile, ...refStudentFiles]));

        const stageNames = [
          "Reading teacher reference...",
          "Reading student assignments...",
          `Creating chunks (${overlapWords ? "overlapping" : "100w linear"})...`,
          `Generating ${safeGramSize}-grams...`,
          "Comparing sections (Jaccard similarity)...",
          "Generating final report...",
        ];
        const progressValues = [15, 32, 50, 68, 86, 100];

        setProgPct(progressValues[0]);
        setProgMsg(stageNames[0]);
        setAeStatus(stageNames[0]);
        setStageStates((prev) => prev.map((_, i) => (i === 0 ? "active" : "idle")));

        const tContent = await extractSafeFile(refTeacherFile, warningsBag);
        const teacherChunks = buildChunksForDoc(tContent);

        await wait(450);
        if (cancelledRef.current) return;

        setProgPct(progressValues[1]);
        setProgMsg(stageNames[1]);
        setAeStatus(stageNames[1]);
        setStageStates((prev) =>
          prev.map((_, idx) => (idx === 0 ? "done" : idx === 1 ? "active" : "idle"))
        );

        const studentDocs = [];
        const teacherFileDetails = [
          { filename: refTeacherFile.name, filesize: refTeacherFile.size, chunks: teacherChunks },
        ];

        for (let i = 0; i < refStudentFiles.length; i++) {
          const sFile = refStudentFiles[i];
          const sContent = await extractSafeFile(sFile, warningsBag);
          const sChunks = buildChunksForDoc(sContent);
          studentDocs.push({ file: sFile, content: sContent, chunks: sChunks });
          teacherFileDetails.push({ filename: sFile.name, filesize: sFile.size, chunks: sChunks });
        }

        if (warningsBag.length > 0) {
          setExtractionWarnings([...warningsBag]);
          showToast(warningsBag[0]);
        }

        await runVaultComparison(
          studentDocs.map((d) => ({ name: d.file.name, content: d.content, chunks: d.chunks })),
          warningsBag
        );

        if (token) {
          api.saveFileData(teacherFileDetails).catch((err) => {
            console.warn("Could not save teacher filedata:", err.message);
          });
        }

        for (let s = 2; s < STAGE_LABELS.length; s++) {
          if (cancelledRef.current) return;
          setProgPct(progressValues[s]);
          setProgMsg(stageNames[s]);
          setAeStatus(stageNames[s]);
          setStageStates((prev) =>
            prev.map((_, idx) => (idx < s ? "done" : idx === s ? "active" : "idle"))
          );
          if (s >= 3) setAnimDocLinesLit(s - 2);
          await wait(500);
        }

        const results = studentDocs.map((sDoc, idx) =>
          buildComparisonRecord(
            refTeacherFile.name,
            tContent,
            teacherChunks,
            sDoc.file.name,
            sDoc.content,
            sDoc.chunks,
            {
              teacherName: refTeacherFile.name,
              studentName: sDoc.file.name,
              fileSize: sDoc.file.size,
              teacherFileSize: refTeacherFile.size,
              studentIndex: idx + 1,
            }
          )
        );

        setStageStates(STAGE_LABELS.map(() => "done"));
        setAnimDone(true);
        setAnimStatusText("Complete");
        setAeStatus("Analysis complete");

        const nextSessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        setSessionId(nextSessionId);
        if (token && results.length > 0) {
          api
            .saveFileResult([
              {
                mode: "teachers",
                sessionId: nextSessionId,
                createdAt: new Date().toISOString(),
                gramSize: safeGramSize,
                thresholds: safeThresholds,
              },
              ...results,
            ])
            .catch((err) => console.warn("Failed to save teacher results:", err.message));
        }

        sessionStorage.setItem("lastSessionMode", "teachers");
        safeSessionStorageSet("lastSessionResult", results);

        await wait(550);
        if (cancelledRef.current) return;
        setSessionThresholds(safeThresholds);
        setResultMode("teachers");
        setTeacherResults(results);
        setActiveTeacherIdx(0);
        setActiveMatchIdx(0);
        setStep(3);
      }
    } catch (err) {
      console.error("Analysis error:", err);
      await showCustomAlert("An error occurred while analyzing the files. Please try again.", "error");
      setStep(1);
    } finally {
      setIsRunning(false);
    }
  };

  // Current active comparison object
  const activeComparison = useMemo(() => {
    if (resultMode === "teachers") {
      return teacherResults[activeTeacherIdx] || teacherResults[0] || null;
    }
    return studentPairs[activePairIdx] || studentPairs[0] || null;
  }, [resultMode, teacherResults, activeTeacherIdx, studentPairs, activePairIdx]);

  const activeThresholds = useMemo(
    () => normalizeRiskThresholds(activeComparison?.thresholds || sessionThresholds),
    [activeComparison, sessionThresholds]
  );

  // Teacher batch KPIs
  const batchStats = useMemo(() => {
    if (resultMode !== "teachers" || teacherResults.length === 0) {
      return { avgSim: 0, maxSim: 0, flagged: 0, clean: 0, totalMatches: 0, moderateMin: 20 };
    }
    return computeTeacherBatchMetrics(teacherResults, activeThresholds);
  }, [resultMode, teacherResults, activeThresholds]);

  // Highlighted paragraphs for active comparison
  const { paragraphsA, paragraphsB, totalMatchMarks } = useMemo(() => {
    if (!activeComparison) {
      return { paragraphsA: [], paragraphsB: [], totalMatchMarks: 0 };
    }
    markARefs.current = [];
    markBRefs.current = [];

    const activeGramSize = Number(activeComparison.gramSize || 4);
    const hasCommonGrams =
      Array.isArray(activeComparison.commonGramsSet) && activeComparison.commonGramsSet.length > 0;

    const pA = hasCommonGrams
      ? buildHighlightedParagraphsFromGrams(
          activeComparison.textA,
          activeComparison.commonGramsSet,
          activeGramSize
        )
      : buildHighlightedParagraphsFromMatches(
          activeComparison.textA,
          activeComparison.filefirstmatches || []
        );

    const pB = hasCommonGrams
      ? buildHighlightedParagraphsFromGrams(
          activeComparison.textB,
          activeComparison.commonGramsSet,
          activeGramSize
        )
      : buildHighlightedParagraphsFromMatches(
          activeComparison.textB,
          activeComparison.filesecondmatches || []
        );

    const countMarks = (paras) =>
      paras.reduce((acc, para) => acc + para.filter((seg) => seg.isMatch).length, 0);

    const countB = countMarks(pB);
    const countA = countMarks(pA);

    return {
      paragraphsA: pA,
      paragraphsB: pB,
      totalMatchMarks: countB > 0 ? countB : countA,
    };
  }, [activeComparison]);

  const scrollToMatch = (idx) => {
    setActiveMatchIdx(idx);
    const markB = markBRefs.current[idx];
    const markA = markARefs.current[idx];
    if (markB) markB.scrollIntoView({ behavior: "smooth", block: "center" });
    if (markA) markA.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  useEffect(() => {
    setActiveMatchIdx(0);
  }, [activeTeacherIdx, activePairIdx, step]);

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

  const handleExportCsv = () => {
    if (exportTeacherResultsCsv(teacherResults, "classroom_plagiarism_report.csv", activeThresholds)) {
      showToast("CSV summary exported");
    }
  };

  const handleDownloadPdf = async () => {
    const batchItems = resultMode === "teachers" ? teacherResults : studentPairs;
    const targetItem = batchItems[resultMode === "teachers" ? activeTeacherIdx : activePairIdx] || activeComparison;
    if (!targetItem) return;
    try {
      const { downloadReportPdf } = await import("../utils/pdfReport");
      const activePayload = buildDetailedReportPayload(targetItem, resultMode, {
        thresholds: activeThresholds,
      });
      if (
        downloadReportPdf({
          report: activePayload,
          activeReport: activePayload,
          batchItems,
          thresholds: activeThresholds,
        })
      ) {
        showToast("PDF report downloaded");
      }
    } catch (err) {
      console.error("PDF generation failed:", err);
      showToast("Could not generate PDF report");
    }
  };

  const handleOpenDetailedReport = (overrideIndex) => {
    const batchItems = resultMode === "teachers" ? teacherResults : studentPairs;
    const activeIndex =
      typeof overrideIndex === "number"
        ? overrideIndex
        : resultMode === "teachers"
        ? activeTeacherIdx
        : activePairIdx;
    const targetItem = batchItems[activeIndex] || activeComparison;
    if (!targetItem) return;

    const payload = buildDetailedReportPayload(targetItem, resultMode, {
      batchItems,
      activeIndex,
      sessionId,
      thresholds: activeThresholds,
    });
    safeSessionStorageSet("reportData", payload);
    navigate("/report", { state: { report: payload } });
  };

  const handleSaveReferenceToLibrary = async () => {
    if (!refTeacherFile || savingRef) return;
    setSavingRef(true);
    try {
      const { text } = await extractTextWithMeta(refTeacherFile);
      if (!text || !text.trim()) {
        showToast("Could not extract text from reference file.");
        return;
      }
      const entry = {
        title: (refSaveTitle.trim() || refTeacherFile.name).slice(0, 120),
        filename: refTeacherFile.name,
        text,
        wordCount: countWords(text),
      };
      if (isAuthenticated && token) {
        const updated = await api.saveReference(entry);
        setSavedRefs(updated);
      } else {
        const localItem = { ...entry, _id: `local-${Date.now()}`, savedAt: new Date().toISOString() };
        const next = [...savedRefs, localItem];
        setSavedRefs(next);
        localStorage.setItem("assigncheck_saved_refs", JSON.stringify(next));
      }
      setRefSaveTitle("");
      showToast(`Saved "${entry.title}" to reference library`);
    } catch (err) {
      showToast(err.message || "Failed to save reference");
    } finally {
      setSavingRef(false);
    }
  };

  const handleLoadSavedReference = (refItem) => {
    if (!refItem?.text) return;
    const fname = refItem.filename || `${refItem.title || "reference"}.txt`;
    const virtualFile = new File([refItem.text], fname, { type: "text/plain" });
    setRefTeacherFile(virtualFile);
    showToast(`Loaded reference: ${refItem.title || fname}`);
  };

  const handleDeleteSavedReference = async (refId) => {
    try {
      if (isAuthenticated && token && !String(refId).startsWith("local-")) {
        const updated = await api.deleteReference(refId);
        setSavedRefs(updated);
      } else {
        const next = savedRefs.filter((r) => (r._id || r.title) !== refId);
        setSavedRefs(next);
        localStorage.setItem("assigncheck_saved_refs", JSON.stringify(next));
      }
      showToast("Reference removed from library");
    } catch (err) {
      showToast(err.message || "Failed to remove reference");
    }
  };

  const handleOpenVaultReport = (vaultHit) => {
    const payload = buildDetailedReportPayload(vaultHit, "students", {
      thresholds: activeThresholds,
    });
    safeSessionStorageSet("reportData", payload);
    navigate("/report", { state: { report: payload } });
  };

  const handleNewAnalysis = () => {
    sessionStorage.removeItem("lastSessionMode");
    sessionStorage.removeItem("lastSessionResult");
    setStudentFiles([]);
    setRefStudentFiles([]);
    setRefTeacherFile(null);
    setStudentPairs([]);
    setTeacherResults([]);
    setVaultMatches([]);
    setVaultCheckedCount(0);
    setActivePairIdx(0);
    setActiveTeacherIdx(0);
    setStep(1);
    window.scrollTo(0, 0);
  };

  const topScore =
    resultMode === "teachers" ? batchStats.avgSim : activeComparison?.roundedscore || 0;
  const pairLeftName =
    activeComparison?.teacherName || activeComparison?.filenames?.[0] || "Document A";
  const pairRightName =
    activeComparison?.studentName || activeComparison?.filenames?.[1] || "Document B";
  const pairLeftType = getFileType(pairLeftName);
  const pairRightType = getFileType(pairRightName);
  const differentSections =
    topScore < 100 ? Math.max(1, 10 - Math.ceil(topScore / 10)) : 0;

  return (
    <div className="checker-page">
      <Navbar variant="inner" />

      {/* Sticky 3-Step Progress Bar */}
      <div className="progress">
        <div className="progress-inner">
          <div className={`p-step${step === 1 ? " active" : step > 1 ? " done" : ""}`}>
            <span className="p-num">1</span>
            <span>Upload</span>
          </div>
          <div className={`p-connector${step > 1 ? " filled" : ""}`} />
          <div className={`p-step${step === 2 ? " active" : step > 2 ? " done" : ""}`}>
            <span className="p-num">2</span>
            <span>Analyzing</span>
          </div>
          <div className={`p-connector${step === 3 ? " active filled" : ""}`} />
          <div className={`p-step${step === 3 ? " active" : ""}`}>
            <span className="p-num">3</span>
            <span>Results</span>
          </div>
        </div>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={leftInputRef}
        type="file"
        accept=".pdf,.docx,.txt,.pptx"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files) addIncomingFiles(Array.from(e.target.files), false);
          e.target.value = "";
        }}
      />
      <input
        ref={rightInputRef}
        type="file"
        accept=".pdf,.docx,.txt,.pptx"
        hidden
        onChange={(e) => {
          if (e.target.files) addIncomingFiles(Array.from(e.target.files), true);
          e.target.value = "";
        }}
      />
      <input
        ref={templateInputRef}
        type="file"
        accept=".pdf,.docx,.txt,.pptx"
        hidden
        onChange={(e) => {
          if (e.target.files?.[0]) setTemplateFile(e.target.files[0]);
          e.target.value = "";
        }}
      />

      <main className="workspace">
        {!isAuthenticated && (
          <div className="guest-banner" style={{ marginBottom: 20 }}>
            <span>
              You&apos;re analyzing locally. Sign in to automatically save uploaded files and
              reports to your account history.
            </span>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => openAuthModal("login")}
            >
              Sign In
            </button>
          </div>
        )}

        {/* STEP 1 · UPLOAD */}
        {step === 1 && (
          <section className="ws-view" aria-label="Upload assignments">
            <div className="mode-bar">
              <h2>Analyze Assignment</h2>
              <div className="mode-cards" role="radiogroup" aria-label="Comparison mode">
                <button
                  type="button"
                  className={`mode-card${mode === "student" ? " selected" : ""}`}
                  data-mode="student"
                  role="radio"
                  aria-checked={mode === "student"}
                  onClick={() => handleModeChange("student")}
                >
                  <span className="m-icon">
                    <Icon name="users" />
                  </span>
                  <span>Student vs Student</span>
                  <span className="m-radio" />
                </button>
                <button
                  type="button"
                  className={`mode-card${mode === "reference" ? " selected" : ""}`}
                  data-mode="reference"
                  role="radio"
                  aria-checked={mode === "reference"}
                  onClick={() => handleModeChange("reference")}
                >
                  <span className="m-icon">
                    <Icon name="book" />
                  </span>
                  <span>Teacher vs Student</span>
                  <span className="m-radio" />
                </button>
              </div>
            </div>

            <div className={`upload-layout ${mode === "student" ? "single" : "dual"}`}>
              {/* LEFT ZONE */}
              <div className={`zone zone-left${dragLeft ? " dragover" : ""}`}>
                <div className="zone-head">
                  <span className="z-chip">{mode === "student" ? "S1" : "S"}</span>
                  <b>{mode === "student" ? "Student Assignments" : "Student Assignment"}</b>
                  <div className="zone-mode-toggle" role="tablist" aria-label="Student input method">
                    <button
                      type="button"
                      className={leftInputMode === "upload" ? "active" : ""}
                      onClick={() => setLeftInputMode("upload")}
                    >
                      Upload
                    </button>
                    <button
                      type="button"
                      className={leftInputMode === "paste" ? "active" : ""}
                      onClick={() => setLeftInputMode("paste")}
                    >
                      Paste Text
                    </button>
                  </div>
                </div>
                {leftInputMode === "paste" ? (
                  <PasteTextPanel
                    titlePlaceholder={
                      mode === "student"
                        ? `student_${studentFiles.length + 1}`
                        : `student_${refStudentFiles.length + 1}`
                    }
                    submitLabel="Add Assignment"
                    onSubmitText={(virtualFile) => {
                      addIncomingFiles([virtualFile], false);
                      showToast(`Added ${virtualFile.name}`);
                    }}
                  />
                ) : (
                  <div
                    className="zone-drop"
                    role="button"
                    tabIndex={0}
                    aria-label="Upload student assignment files"
                    onClick={() => leftInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") leftInputRef.current?.click();
                    }}
                    onDragEnter={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDragLeft(true);
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDragLeft(false);
                    }}
                    onDrop={(e) => handleDrop(e, false)}
                  >
                    <span className="z-icon">
                      <Icon name="upload" />
                    </span>
                    <b>Drag &amp; Drop Files</b>
                    <span>or click to browse</span>
                    <div className="z-fmts">
                      <span>PDF</span>
                      <span>DOCX</span>
                      <span>PPTX</span>
                      <span>TXT</span>
                    </div>
                  </div>
                )}

                {mode === "reference" && refStudentFiles.length > 0 && (
                  <div className="file-list">
                    {refStudentFiles.map((f, idx) => (
                      <FileRow
                        key={`${f.name}-${idx}`}
                        file={f}
                        onRemove={() =>
                          setRefStudentFiles((prev) => prev.filter((_, i) => i !== idx))
                        }
                      />
                    ))}
                  </div>
                )}

                <div className="file-count">
                  {mode === "student"
                    ? `${studentFiles.length} ${studentFiles.length === 1 ? "file" : "files"}`
                    : `${refStudentFiles.length} ${refStudentFiles.length === 1 ? "file" : "files"}`}
                </div>
              </div>

              {/* RIGHT PANEL (Student vs Student) */}
              {mode === "student" ? (
                <div className="file-panel">
                  <div className="file-panel-head">
                    <span>Uploaded Files</span>
                    <span className="file-count-badge">{studentFiles.length}</span>
                  </div>
                  {studentFiles.length === 0 ? (
                    <div className="file-list-empty">
                      No files selected yet. Drop or select 2 or more files on the left.
                    </div>
                  ) : (
                    <div className="file-list-scroll">
                      {studentFiles.map((f, idx) => (
                        <FileRow
                          key={`${f.name}-${idx}`}
                          file={f}
                          onRemove={() =>
                            setStudentFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                        />
                      ))}
                    </div>
                  )}
                  <div className="file-count">{studentFiles.length} files selected</div>
                </div>
              ) : (
                /* RIGHT ZONE (Teacher Reference) */
                <div className={`zone zone-right ref${dragRight ? " dragover" : ""}`}>
                  <div className="zone-head">
                    <span className="z-chip">R</span>
                    <b>Teacher Reference Answer</b>
                    <div className="zone-mode-toggle" role="tablist" aria-label="Reference input method">
                      <button
                        type="button"
                        className={rightInputMode === "upload" ? "active" : ""}
                        onClick={() => setRightInputMode("upload")}
                      >
                        Upload
                      </button>
                      <button
                        type="button"
                        className={rightInputMode === "paste" ? "active" : ""}
                        onClick={() => setRightInputMode("paste")}
                      >
                        Paste Text
                      </button>
                    </div>
                  </div>
                  {rightInputMode === "paste" ? (
                    <PasteTextPanel
                      titlePlaceholder="teacher_reference"
                      submitLabel="Set Reference"
                      onSubmitText={(virtualFile) => {
                        addIncomingFiles([virtualFile], true);
                        showToast(`Set ${virtualFile.name} as teacher reference`);
                      }}
                    />
                  ) : (
                    <div
                      className="zone-drop"
                      role="button"
                      tabIndex={0}
                      aria-label="Upload teacher reference file"
                      onClick={() => rightInputRef.current?.click()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") rightInputRef.current?.click();
                      }}
                      onDragEnter={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDragRight(true);
                      }}
                      onDragLeave={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setDragRight(false);
                      }}
                      onDrop={(e) => handleDrop(e, true)}
                    >
                      <span className="z-icon">
                        <Icon name="upload" />
                      </span>
                      <b>Drag &amp; Drop File</b>
                      <span>or click to browse</span>
                      <div className="z-fmts">
                        <span>PDF</span>
                        <span>DOCX</span>
                        <span>PPTX</span>
                        <span>TXT</span>
                      </div>
                    </div>
                  )}
                  {refTeacherFile && (
                    <div className="file-list">
                      <FileRow file={refTeacherFile} onRemove={() => setRefTeacherFile(null)} />
                      <div className="ref-save-row">
                        <input
                          type="text"
                          className="ref-save-input"
                          placeholder="Save label (e.g. CS101 Lab 2)"
                          value={refSaveTitle}
                          onChange={(e) => setRefSaveTitle(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          disabled={savingRef}
                          onClick={handleSaveReferenceToLibrary}
                        >
                          {savingRef ? "Saving..." : "Save to Library"}
                        </button>
                      </div>
                    </div>
                  )}
                  {savedRefs.length > 0 && (
                    <div className="ref-library-box">
                      <span className="ref-lib-title">Saved Teacher References ({savedRefs.length})</span>
                      <div className="ref-lib-list">
                        {savedRefs.map((refItem, rIdx) => {
                          const rid = refItem._id || refItem.title || rIdx;
                          return (
                            <div className="ref-lib-chip" key={rid}>
                              <button
                                type="button"
                                className="ref-lib-load"
                                onClick={() => handleLoadSavedReference(refItem)}
                                title={`Use ${refItem.title} (${refItem.wordCount || 0} words)`}
                              >
                                {refItem.title || refItem.filename}
                              </button>
                              <button
                                type="button"
                                className="ref-lib-del"
                                aria-label="Remove saved reference"
                                onClick={() => handleDeleteSavedReference(rid)}
                              >
                                &times;
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <div className="file-count">
                    {refTeacherFile ? "1 file selected" : "0 files"}
                  </div>
                </div>
              )}
            </div>

            {/* Engine Settings, Exclusions & Thresholds */}
            <div className="options-card">
              <button
                type="button"
                className="options-toggle-btn"
                aria-expanded={showOptions}
                onClick={() => setShowOptions((o) => !o)}
              >
                <span className="opt-title">
                  <Icon name="shield" />
                  Analysis Settings &amp; Exclusions ({gramSize}-gram
                  {useOverlap ? " · Overlap" : ""}
                  {ignoreQuotes || ignoreBibliography || templateFile ? " · Exclusions Active" : ""})
                </span>
                <span className="opt-caret">{showOptions ? "Hide ▲" : "Customize ▼"}</span>
              </button>

              {showOptions && (
                <div className="options-grid">
                  <div className="opt-group">
                    <span className="opt-lbl">Detection Sensitivity</span>
                    <div className="opt-pills">
                      {[
                        { val: 3, label: "Strict (3-gram)" },
                        { val: 4, label: "Balanced (4-gram)" },
                        { val: 6, label: "Exact (6-gram)" },
                      ].map((preset) => (
                        <button
                          key={preset.val}
                          type="button"
                          className={`opt-pill${gramSize === preset.val ? " active" : ""}`}
                          onClick={() => setGramSize(preset.val)}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <label className="opt-check">
                      <input
                        type="checkbox"
                        checked={useOverlap}
                        onChange={(e) => setUseOverlap(e.target.checked)}
                      />
                      <span>25-word chunk overlap (catches boundary splits)</span>
                    </label>
                  </div>

                  <div className="opt-group">
                    <span className="opt-lbl">Academic Exclusions</span>
                    <label className="opt-check">
                      <input
                        type="checkbox"
                        checked={ignoreQuotes}
                        onChange={(e) => setIgnoreQuotes(e.target.checked)}
                      />
                      <span>Ignore double-quoted text (&ldquo;...&rdquo;)</span>
                    </label>
                    <label className="opt-check">
                      <input
                        type="checkbox"
                        checked={ignoreBibliography}
                        onChange={(e) => setIgnoreBibliography(e.target.checked)}
                      />
                      <span>Ignore References / Bibliography section</span>
                    </label>
                    <div className="opt-template-row">
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => templateInputRef.current?.click()}
                      >
                        <Icon name="file" />
                        {templateFile ? `Template: ${templateFile.name}` : "Exclude Question Template"}
                      </button>
                      {templateFile && (
                        <button
                          type="button"
                          className="opt-clear-btn"
                          onClick={() => setTemplateFile(null)}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="opt-group">
                    <span className="opt-lbl">Custom Risk Cutoffs (%)</span>
                    <div className="opt-thresholds">
                      <label>
                        <span>Moderate from %</span>
                        <input
                          type="number"
                          min={5}
                          max={75}
                          value={thresholds.moderateMin}
                          onChange={(e) =>
                            setThresholds((prev) =>
                              normalizeRiskThresholds({ ...prev, moderateMin: e.target.value })
                            )
                          }
                        />
                      </label>
                      <label>
                        <span>High Risk from %</span>
                        <input
                          type="number"
                          min={15}
                          max={95}
                          value={thresholds.highMin}
                          onChange={(e) =>
                            setThresholds((prev) =>
                              normalizeRiskThresholds({ ...prev, highMin: e.target.value })
                            )
                          }
                        />
                      </label>
                    </div>
                    <span className="opt-hint">
                      Clean &lt; {thresholds.moderateMin}% · Moderate {thresholds.moderateMin}–
                      {thresholds.highMin - 1}% · High &ge; {thresholds.highMin}%
                    </span>
                    <label className="opt-check">
                      <input
                        type="checkbox"
                        disabled={!isAuthenticated}
                        checked={checkVault && isAuthenticated}
                        onChange={(e) => setCheckVault(e.target.checked)}
                      />
                      <span>
                        Check against my saved repository
                        {!isAuthenticated ? " (Sign in required)" : ""}
                      </span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            <div className="analyze-bar">
              <div className="analyze-summary">
                <span className="as-icon">
                  <Icon name="info" />
                </span>
                {mode === "student" ? (
                  <span>
                    Upload <b>two or more student files</b> to compare them against each other.
                  </span>
                ) : (
                  <span>
                    Upload a <b>student file</b> and the <b>teacher reference</b> to compare.
                  </span>
                )}
              </div>
              <button
                type="button"
                className="analyze-btn"
                disabled={!canAnalyze}
                aria-disabled={!canAnalyze}
                onClick={runAnalysis}
              >
                <Icon name="zap" />
                <span>Analyze Assignment</span>
                <Icon name="arrowR" className="ic arrow" />
              </button>
            </div>
          </section>
        )}

        {/* STEP 2 · ANIMATION */}
        {step === 2 && (
          <section className="ws-view" aria-label="Analysis in progress">
            <div className="anim-wrap">
              <div className="anim-head">
                <h3>{animTitle}</h3>
                <span className={`anim-status${animDone ? " done" : ""}`}>
                  <i className="dot" />
                  <span>{animStatusText}</span>
                </span>
              </div>

              <div className="anim-stage p-comparing p-scanning" ref={animStageRef}>
                <svg className="a-connections" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  {animDocs.map((d, idx) => (
                    <line
                      key={idx}
                      ref={(el) => (animLineRefs.current[idx] = el)}
                      style={{ opacity: animDocLinesLit > 0 ? 0.6 : 0.25 }}
                    />
                  ))}
                </svg>
                <i className="scan-beam" />

                {animDocs.map((doc, idx) => (
                  <div
                    key={idx}
                    ref={(el) => (animDocRefs.current[idx] = el)}
                    className="a-doc"
                    style={doc.pos}
                  >
                    <div className="a-doc-head">
                      <div className="a-avatar" style={{ background: `var(${doc.color})` }}>
                        {doc.chip}
                      </div>
                      <div className="a-id">
                        <span className="a-name">{doc.label}</span>
                        <span className="a-fname">{doc.displayName}</span>
                      </div>
                    </div>
                    <div className="a-lines">
                      {[1, 2, 3, 4, 5].map((n) => {
                        const lit = n <= 3 && animDocLinesLit >= n;
                        return (
                          <div
                            key={n}
                            className={`a-line${lit ? ` found hl-${(idx % 2) + 1}` : ""}`}
                          >
                            {n <= 3 && (
                              <i className="tag" style={{ background: `var(${doc.color})` }}>
                                {n}
                              </i>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className={`a-engine ${animDone ? "done" : "active"}`}>
                  <div className="ae-icon">
                    <Icon name="scan" />
                  </div>
                  <div className="ae-title">Analysis Engine</div>
                  <div className="ae-status">{aeStatus}</div>
                  <div className="ae-stages">
                    {STAGE_LABELS.map((label, idx) => (
                      <div
                        key={label}
                        className={`ae-stage${
                          stageStates[idx] === "active"
                            ? " active"
                            : stageStates[idx] === "done"
                            ? " done"
                            : ""
                        }`}
                      >
                        <i className="stage-dot" />
                        {label}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="anim-progress">
                <div className="prog-row">
                  <div className="prog-bar">
                    <div className="prog-fill" style={{ width: `${progPct}%` }} />
                  </div>
                  <div className="prog-pct">{progPct}%</div>
                </div>
                <div className="prog-msg">{progMsg}</div>
              </div>
            </div>
          </section>
        )}

        {/* STEP 3 · RESULTS */}
        {step === 3 && activeComparison && (
          <section className="ws-view" aria-label="Analysis results">
            <div className="results-wrap">
              {extractionWarnings.length > 0 && (
                <div className="extract-warning-banner" role="alert">
                  <Icon name="alert" />
                  <div>
                    <strong>Text Extraction Notice:</strong>
                    <ul>
                      {extractionWarnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
              {/* Top Summary */}
              <div className="res-top">
                <div className="res-score">
                  <div>
                    <div className="big">
                      <AnimatedPercent target={topScore} />
                    </div>
                    <div className="lbl">
                      {resultMode === "teachers" ? "Class Average Similarity" : "Overall Similarity"}
                    </div>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="pair">
                      <span className="file" title={pairLeftName}>
                        {pairLeftName}
                      </span>
                      <span className="arrow">↔</span>
                      <span className="file" title={pairRightName}>
                        {pairRightName}
                      </span>
                    </div>
                    <div className="lbl" style={{ marginTop: 6 }}>
                      {resultMode === "teachers"
                        ? "Teacher Reference Comparison"
                        : studentPairs.length > 1
                        ? "Selected comparison pair"
                        : "Highest similarity pair"}
                    </div>
                  </div>
                </div>

                <div className="res-metrics">
                  <div className="metric">
                    <b>
                      {resultMode === "teachers"
                        ? teacherResults.length + 1
                        : studentFiles.length || activeComparison.filenames?.length || 2}
                    </b>
                    <span>Files Analyzed</span>
                  </div>
                  <div className="metric">
                    <b>
                      {resultMode === "teachers"
                        ? batchStats.totalMatches
                        : activeComparison.similarwords || 0}
                    </b>
                    <span>Matching Sections</span>
                  </div>
                  <div className="metric">
                    <b>{differentSections}</b>
                    <span>Different Sections</span>
                  </div>
                  <div className="metric">
                    <b>
                      {activeComparison.filesecondmatches?.length ||
                        Math.round((activeComparison.roundedscore || 0) * 0.5)}
                    </b>
                    <span>Matching Phrases</span>
                  </div>
                </div>
              </div>

              {/* Multi-pair selector for 3+ Student vs Student files */}
              {resultMode === "students" && studentPairs.length > 1 && (
                <div className="compare-table">
                  <h5>
                    <Icon name="list" style={{ width: 16, height: 16 }} />
                    All Student Pairs ({studentPairs.length} comparisons)
                  </h5>
                  <div className="compare-list">
                    {studentPairs.map((pair, idx) => (
                      <button
                        key={`${pair.filenames.join("-")}-${idx}`}
                        type="button"
                        className={`compare-row${idx === activePairIdx ? " selected" : ""}`}
                        onClick={() => setActivePairIdx(idx)}
                      >
                        <div className="cr-files">
                          <span>{pair.filenames[0]}</span>
                          <span className="cr-arrow">↔</span>
                          <span>{pair.filenames[1]}</span>
                        </div>
                        <span className="cr-score">{pair.roundedscore}%</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Batch Overview Leaderboard for Teacher vs Student */}
              {resultMode === "teachers" && teacherResults.length > 0 && (
                <div className="batch-overview">
                  <div className="batch-title-row">
                    <div>
                      <h4>
                        <Icon name="list" style={{ width: 18, height: 18 }} />
                        Batch Submissions Leaderboard
                      </h4>
                      <p className="batch-sub">
                        Classroom comparison overview against teacher reference answer.
                      </p>
                    </div>
                    <div className="batch-actions">
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        onClick={() => handleOpenDetailedReport()}
                      >
                        <Icon name="grid" />
                        Full Grid Report
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={handleExportCsv}
                      >
                        <Icon name="file" />
                        Export CSV
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={handleDownloadPdf}
                      >
                        <Icon name="download" />
                        Download PDF
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        onClick={() => window.print()}
                      >
                        <Icon name="printer" />
                        Print Summary
                      </button>
                    </div>
                  </div>

                  <div className="batch-kpis">
                    <div className="kpi-card">
                      <span className="kpi-val">{batchStats.avgSim}%</span>
                      <span className="kpi-lbl">Class Average</span>
                    </div>
                    <div className="kpi-card">
                      <span className="kpi-val">{batchStats.maxSim}%</span>
                      <span className="kpi-lbl">Highest Risk</span>
                    </div>
                    <div className="kpi-card">
                      <span className="kpi-val">{batchStats.flagged}</span>
                      <span className="kpi-lbl">Flagged (&ge;{activeThresholds.moderateMin}%)</span>
                    </div>
                    <div className="kpi-card">
                      <span className="kpi-val">{batchStats.clean}</span>
                      <span className="kpi-lbl">Original (&lt;{activeThresholds.moderateMin}%)</span>
                    </div>
                  </div>

                  <div className="table-wrap">
                    <table className="batch-table">
                      <thead>
                        <tr>
                          <th>Rank</th>
                          <th>Student Submission</th>
                          <th>Words</th>
                          <th>Similarity Score</th>
                          <th>Risk Assessment</th>
                          <th>Matched Phrases</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {teacherResults.map((res, idx) => {
                          const score = res.roundedscore || 0;
                          const risk = getRiskMeta(score, activeThresholds);
                          const words = countWords(res.textB || "");
                          const matchCount = res.filesecondmatches ? res.filesecondmatches.length : 0;

                          return (
                            <tr
                              key={`${res.studentName}-${idx}`}
                              className={idx === activeTeacherIdx ? "active-row" : ""}
                              onClick={() => setActiveTeacherIdx(idx)}
                            >
                              <td>
                                <strong>#{idx + 1}</strong>
                              </td>
                              <td>
                                <strong>{res.studentName || `Student ${idx + 1}`}</strong>
                              </td>
                              <td>{words} words</td>
                              <td>
                                <span className="kpi-val" style={{ fontSize: 16 }}>
                                  {score}%
                                </span>
                              </td>
                              <td>
                                <span className={`risk-badge ${risk.key}`}>{risk.badge}</span>
                              </td>
                              <td>{matchCount} phrases</td>
                              <td>
                                <button
                                  type="button"
                                  className="btn-inspect"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveTeacherIdx(idx);
                                    document
                                      .getElementById("comparePanels")
                                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                                  }}
                                >
                                  Inspect
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Saved Repository Vault Matches */}
              {checkVault && (
                <div className="vault-matches-card">
                  <div className="vault-head">
                    <h4>
                      <Icon name="folder" style={{ width: 17, height: 17 }} />
                      Saved Repository Vault Check ({vaultCheckedCount} past files scanned)
                    </h4>
                    <span className="vault-badge">
                      {vaultMatches.length} overlap{vaultMatches.length === 1 ? "" : "s"} (&ge;10%)
                    </span>
                  </div>
                  {vaultMatches.length === 0 ? (
                    <p className="vault-empty">
                      No matches &ge;10% found against previously uploaded files in your account.
                    </p>
                  ) : (
                    <div className="vault-list">
                      {vaultMatches.map((vm, vIdx) => {
                        const risk = getRiskMeta(vm.roundedscore, activeThresholds);
                        return (
                          <div className="vault-row" key={`${vm.currentFilename}-${vm.vaultFilename}-${vIdx}`}>
                            <div className="vault-files">
                              <strong>{vm.currentFilename}</strong>
                              <span>matched previous upload</span>
                              <b>{vm.vaultFilename}</b>
                            </div>
                            <span className={`risk-badge ${risk.key}`}>{vm.roundedscore}%</span>
                            <button
                              type="button"
                              className="btn-inspect"
                              onClick={() => handleOpenVaultReport(vm)}
                            >
                              Inspect in Report
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Student Selector Tabs (when >1 student in teacher mode) */}
              {resultMode === "teachers" && teacherResults.length > 1 && (
                <div className="student-tabs-wrap">
                  <div className="tabs-label">
                    <Icon name="users" style={{ width: 16, height: 16 }} />
                    Student Submissions (Click to inspect):
                  </div>
                  <div className="student-tabs">
                    {teacherResults.map((r, idx) => {
                      const score = r.roundedscore || 0;
                      const risk = getRiskMeta(score, activeThresholds);
                      return (
                        <button
                          key={`${r.studentName}-${idx}`}
                          type="button"
                          className={`student-tab${idx === activeTeacherIdx ? " active" : ""}`}
                          onClick={() => setActiveTeacherIdx(idx)}
                        >
                          <span>{r.studentName || `Student ${idx + 1}`}</span>
                          <span className={`tab-badge ${risk.key}`}>{score}%</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Phrase Inspector Match Navigator Bar */}
              {totalMatchMarks > 0 && (
                <div className="match-nav-bar">
                  <div className="mn-left">
                    <span className="mn-title">
                      <Icon name="target" style={{ width: 16, height: 16 }} />
                      Phrase Inspector:
                    </span>
                    <span className="mn-info">
                      {totalMatchMarks} matching phrase section{totalMatchMarks === 1 ? "" : "s"}{" "}
                      detected
                    </span>
                  </div>
                  <div className="mn-controls">
                    <button
                      type="button"
                      className="mn-btn"
                      disabled={totalMatchMarks <= 1}
                      onClick={() =>
                        scrollToMatch((activeMatchIdx - 1 + totalMatchMarks) % totalMatchMarks)
                      }
                    >
                      ▲ Previous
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
                      Next ▼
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

              {/* Side-by-Side Comparison Panels */}
              <div className="compare-panels" id="comparePanels">
                <div className="panel panel-a">
                  <div className="panel-head">
                    <span className="p-chip">{resultMode === "teachers" ? "R" : "A"}</span>
                    <b title={pairLeftName}>{pairLeftName}</b>
                    <span className="p-fmt">{pairLeftType.label}</span>
                  </div>
                  <div
                    className="panel-body"
                    ref={panelABodyRef}
                    onScroll={() => handlePanelScroll("A")}
                  >
                    <HighlightedDocument
                      paragraphs={paragraphsA}
                      markRefs={markARefs}
                      activeMatchIdx={activeMatchIdx}
                    />
                  </div>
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

                <div className={`panel panel-b${resultMode === "teachers" ? " ref" : ""}`}>
                  <div className="panel-head">
                    <span className="p-chip">{resultMode === "teachers" ? "S" : "B"}</span>
                    <b title={pairRightName}>{pairRightName}</b>
                    <span className="p-fmt">{pairRightType.label}</span>
                  </div>
                  <div
                    className="panel-body"
                    ref={panelBBodyRef}
                    onScroll={() => handlePanelScroll("B")}
                  >
                    <HighlightedDocument
                      paragraphs={paragraphsB}
                      markRefs={markBRefs}
                      activeMatchIdx={activeMatchIdx}
                    />
                  </div>
                  <div className="legend">
                    <span>
                      <i className="lg-match" />
                      Matching
                    </span>
                  </div>
                </div>
              </div>

              {/* Details Section */}
              <div className="res-details">
                <div className="detail-card diffs">
                  <h5>
                    <Icon name="target" />
                    Key Differences
                  </h5>
                  <ul>
                    <li>
                      File 1 has{" "}
                      <b>
                        {activeComparison.chunkCountA ||
                          Math.ceil(countWords(activeComparison.textA) / 100)}{" "}
                        chunks
                      </b>{" "}
                      (100 words per chunk).
                    </li>
                    <li>
                      File 2 has{" "}
                      <b>
                        {activeComparison.chunkCountB ||
                          Math.ceil(countWords(activeComparison.textB) / 100)}{" "}
                        chunks
                      </b>{" "}
                      (100 words per chunk).
                    </li>
                    <li>
                      Calculated Jaccard similarity across all 4-gram sets:{" "}
                      <b>{activeComparison.roundedscore || 0}%</b>.
                    </li>
                  </ul>
                </div>

                <div className="detail-card matches">
                  <h5>
                    <Icon name="check" />
                    Matching Content
                  </h5>
                  <ul>
                    <li>Processed using sliding 4-gram overlapping windows.</li>
                    <li>
                      {(activeComparison.roundedscore || 0) > 20
                        ? "Significant matching phrases detected."
                        : "Low phrase similarity across sections."}
                    </li>
                    <li>
                      Total matched 4-gram phrases:{" "}
                      <b>{activeComparison.similarwords || totalMatchMarks}</b>.
                    </li>
                  </ul>
                </div>
              </div>

              {/* Actions */}
              <div className="res-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={handleDownloadPdf}
                >
                  <Icon name="download" />
                  Download PDF
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => handleOpenDetailedReport()}
                >
                  <Icon name="file" />
                  Full Detailed Report
                </button>
                <button type="button" className="btn btn-primary" onClick={handleNewAnalysis}>
                  <Icon name="refresh" />
                  New Analysis
                </button>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
