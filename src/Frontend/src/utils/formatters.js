export function formatBytes(bytes) {
  const num = Number(bytes) || 0;
  if (num <= 0) return "0 B";

  const units = ["B", "KB", "MB", "GB"];
  let index = 0;
  let size = num;

  while (size >= 1024 && index < units.length - 1) {
    size /= 1024;
    index++;
  }

  if (index === 0) return `${Math.round(size)} B`;
  return `${size.toFixed(2)} ${units[index]}`;
}

export function formatShortFileSize(bytes) {
  const size = Number(bytes) || 0;
  if (size >= 1048576) return `${(size / 1048576).toFixed(1)} MB`;
  if (size >= 1024) return `${Math.round(size / 1024)} KB`;
  return `${size} B`;
}

export function formatDate(value, locale = "en-US") {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function getFileType(filename = "") {
  const ext = String(filename).split(".").pop()?.toLowerCase() || "";
  const types = {
    pdf: { label: "PDF", color: "--danger", icon: "pdf", className: "pdf" },
    docx: { label: "DOCX", color: "--s1", icon: "docx", className: "docx" },
    doc: { label: "DOC", color: "--s1", icon: "docx", className: "docx" },
    pptx: { label: "PPTX", color: "--warn", icon: "pptx", className: "pptx" },
    ppt: { label: "PPT", color: "--warn", icon: "pptx", className: "pptx" },
    txt: { label: "TXT", color: "--good", icon: "txt", className: "txt" },
  };
  return types[ext] || { label: "FILE", color: "--muted", icon: "txt", className: "txt" };
}

export function getInitial(name, email) {
  const source = (name || email || "U").trim();
  return source.charAt(0).toUpperCase() || "U";
}

export function countWords(text = "") {
  const trimmed = String(text).trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/**
 * Parses `filesprocesed` stored in MongoDB (array of session arrays or flat report objects)
 * into normalized analysis entries sorted newest-first.
 */
export function parseAnalysisSessions(resultRecords) {
  const sessions = [];
  const records = Array.isArray(resultRecords)
    ? resultRecords
    : resultRecords && typeof resultRecords === "object"
    ? [resultRecords]
    : [];

  records.forEach((record) => {
    const rawList =
      record?.filesprocesed ||
      record?.filesProcessed ||
      record?.analysisResults ||
      record?.reports ||
      [];

    if (!Array.isArray(rawList)) return;

    rawList.forEach((entry, idx) => {
      if (Array.isArray(entry) && entry.length > 0) {
        const meta = entry[0] && entry[0].mode ? entry[0] : { mode: "students" };
        const items = entry.filter((item) => item && !item.mode && (item.filenames || item.roundedscore !== undefined));
        if (items.length === 0) return;

        const maxScore = items.reduce((max, item) => Math.max(max, Number(item.roundedscore || 0)), 0);
        const avgScore = Math.round(
          items.reduce((sum, item) => sum + Number(item.roundedscore || 0), 0) / items.length
        );
        const analyzedAt =
          meta.createdAt ||
          items[0]?.analyzedAt ||
          items[0]?.createdAt ||
          null;

        sessions.push({
          id: `${idx}-${items[0]?.filenames?.join("-") || "session"}`,
          rawIndex: idx,
          sessionId: meta.sessionId || null,
          title: meta.title || "",
          mode: meta.mode === "teachers" ? "teachers" : "students",
          thresholds: meta.thresholds || null,
          gramSize: Number(meta.gramSize || items[0]?.gramSize || 4),
          items,
          primaryItem: items[0],
          score: meta.mode === "teachers" ? avgScore : Number(items[0]?.roundedscore || 0),
          maxScore,
          avgScore,
          analyzedAt,
        });
      } else if (entry && typeof entry === "object" && (entry.filenames || entry.roundedscore !== undefined)) {
        sessions.push({
          id: entry.id || `${idx}-${entry.filenames?.join("-") || "report"}`,
          rawIndex: idx,
          sessionId: entry.sessionId || null,
          title: entry.title || "",
          mode: entry.mode || "students",
          thresholds: entry.thresholds || null,
          gramSize: Number(entry.gramSize || 4),
          items: [entry],
          primaryItem: entry,
          score: Number(entry.roundedscore ?? entry.score ?? entry.similarity ?? 0),
          maxScore: Number(entry.roundedscore ?? entry.score ?? entry.similarity ?? 0),
          avgScore: Number(entry.roundedscore ?? entry.score ?? entry.similarity ?? 0),
          analyzedAt: entry.analyzedAt || entry.createdAt || null,
        });
      }
    });
  });

  return sessions.reverse();
}

export const DEFAULT_RISK_THRESHOLDS = {
  moderateMin: 20,
  highMin: 50,
};

export function normalizeRiskThresholds(thresholds = {}) {
  const mod = Math.max(5, Math.min(80, Math.round(Number(thresholds?.moderateMin ?? 20))));
  const high = Math.max(mod + 5, Math.min(95, Math.round(Number(thresholds?.highMin ?? 50))));
  return { moderateMin: mod, highMin: high };
}

export function getRiskMeta(score, thresholds = DEFAULT_RISK_THRESHOLDS) {
  const num = Math.min(100, Math.max(0, Number(score || 0)));
  const { moderateMin, highMin } = normalizeRiskThresholds(thresholds);
  if (num >= highMin) {
    return {
      key: "high",
      label: "High Risk",
      badge: `High Risk (≥${highMin}%)`,
      color: "var(--danger-fg)",
      bg: "var(--danger-soft)",
    };
  }
  if (num >= moderateMin) {
    return {
      key: "mid",
      label: "Moderate",
      badge: `Moderate (${moderateMin}–${highMin - 1}%)`,
      color: "var(--warn-fg)",
      bg: "var(--warn-soft)",
    };
  }
  return {
    key: "low",
    label: "Clean",
    badge: `Clean (<${moderateMin}%)`,
    color: "var(--good-fg)",
    bg: "var(--good-soft)",
  };
}

export function computeTeacherBatchMetrics(items = [], thresholds = DEFAULT_RISK_THRESHOLDS) {
  const { moderateMin, highMin } = normalizeRiskThresholds(thresholds);
  if (!Array.isArray(items) || items.length === 0) {
    return {
      totalStudents: 0,
      avgSim: 0,
      maxSim: 0,
      minSim: 0,
      flagged: 0,
      highCount: 0,
      moderateCount: 0,
      clean: 0,
      totalMatches: 0,
      totalSharedGrams: 0,
      moderateMin,
      highMin,
    };
  }

  let totalSim = 0;
  let maxSim = 0;
  let minSim = 100;
  let flagged = 0;
  let highCount = 0;
  let moderateCount = 0;
  let clean = 0;
  let totalMatches = 0;
  let totalSharedGrams = 0;

  items.forEach((r) => {
    const s = Math.min(100, Math.max(0, Math.round(Number(r.roundedscore ?? r.similarity ?? 0))));
    totalSim += s;
    if (s > maxSim) maxSim = s;
    if (s < minSim) minSim = s;
    if (s >= moderateMin) flagged++;
    if (s >= highMin) highCount++;
    else if (s >= moderateMin) moderateCount++;
    else clean++;
    totalMatches += Array.isArray(r.filesecondmatches) ? r.filesecondmatches.length : 0;
    totalSharedGrams += Number(r.similarwords || 0);
  });

  return {
    totalStudents: items.length,
    avgSim: Math.round(totalSim / items.length),
    maxSim,
    minSim,
    flagged,
    highCount,
    moderateCount,
    clean,
    totalMatches,
    totalSharedGrams,
    moderateMin,
    highMin,
  };
}

export function exportTeacherResultsCsv(
  items = [],
  filename = "classroom_plagiarism_report.csv",
  thresholds = DEFAULT_RISK_THRESHOLDS
) {
  if (!Array.isArray(items) || items.length === 0) return false;
  let csv =
    "Rank,Student Submission,Word Count,Similarity %,Risk Level,Shared Grams,Matched Phrases,Verdict,Remarks\n";
  items.forEach((r, idx) => {
    const score = Math.round(Number(r.roundedscore ?? r.similarity ?? 0));
    const risk = getRiskMeta(score, thresholds).label;
    const words = countWords(r.textB || "");
    const matchCount = Array.isArray(r.filesecondmatches) ? r.filesecondmatches.length : 0;
    const sharedGrams = Number(r.similarwords || 0);
    const name = (r.studentName || r.filenames?.[1] || `Student ${idx + 1}`).replace(/"/g, '""');
    const verdict = (r.verdict || "Pending Review").replace(/"/g, '""');
    const remarks = (r.remarks || "").replace(/"/g, '""');
    csv += `${idx + 1},"${name}",${words},${score}%,${risk},${sharedGrams},${matchCount},"${verdict}","${remarks}"\n`;
  });

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return true;
}

export function safeSessionStorageSet(key, value) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function buildDetailedReportPayload(item, mode = "students", extra = {}) {
  if (!item) return null;

  const filenames = Array.isArray(item.filenames)
    ? item.filenames
    : [item.teacherName || "Document A", item.studentName || "Document B"];
  const textA = item.textA || "";
  const textB = item.textB || "";
  const wordsA = countWords(textA);
  const wordsB = countWords(textB);
  const score = Math.min(100, Math.max(0, Math.round(Number(item.roundedscore ?? item.similarity ?? 0))));
  const matchesA = Array.isArray(item.filefirstmatches) ? item.filefirstmatches : [];
  const matchesB = Array.isArray(item.filesecondmatches) ? item.filesecondmatches : [];
  const matchedPhrasesCount = matchesB.length || matchesA.length || Number(item.similarwords || 0);
  const longestMatchWords = [...matchesB, ...matchesA].reduce(
    (max, m) => Math.max(max, Number(m?.length || 0)),
    0
  );
  const chunkScores = Array.isArray(item.chunkScores) ? item.chunkScores : [];

  return {
    mode,
    fileName: mode === "teachers" ? filenames[1] || filenames[0] : `${filenames[0]} ↔ ${filenames[1]}`,
    filenames,
    fileType: (filenames[1] || filenames[0] || "TXT").split(".").pop()?.toUpperCase() || "TXT",
    fileSize: Number(item.fileSize || 0),
    words: wordsB || wordsA || 0,
    wordsA,
    wordsB,
    pages: Math.max(1, Math.ceil((wordsB || wordsA || 1) / 300)),
    analyzedAt: item.analyzedAt || item.createdAt || new Date().toISOString(),
    similarity: score,
    matchingSections: matchedPhrasesCount,
    similarWords: Number(item.similarwords || matchedPhrasesCount || 0),
    longestMatchWords,
    chunkCountA: item.chunkCountA || Math.max(1, Math.ceil(wordsA / 100)),
    chunkCountB: item.chunkCountB || Math.max(1, Math.ceil(wordsB / 100)),
    chunkScores,
    gramSize: Number(item.gramSize || extra.gramSize || 4),
    overlapWords: Number(item.overlapWords || extra.overlapWords || 0),
    thresholds: item.thresholds || extra.thresholds || DEFAULT_RISK_THRESHOLDS,
    verdict: item.verdict || "",
    remarks: item.remarks || "",
    textA,
    textB,
    filefirstmatches: matchesA,
    filesecondmatches: matchesB,
    commonGramsSet: Array.isArray(item.commonGramsSet)
      ? item.commonGramsSet
      : item.commonGramsSet instanceof Set
      ? Array.from(item.commonGramsSet)
      : [],
    sources: filenames.map((name, idx) => ({
      name,
      url: idx === 0 && mode === "teachers" ? "Teacher Reference Document" : "Uploaded Submission",
      percentage: score,
    })),
    filters: {
      copiedContent: matchedPhrasesCount,
      commonTerminology: Math.max(0, Math.round(score * 0.1)),
      longestMatchWords,
      originalPct: Math.max(0, 100 - score),
    },
    ...extra,
  };
}
