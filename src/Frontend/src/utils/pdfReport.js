import { jsPDF } from "jspdf";
import {
  computeTeacherBatchMetrics,
  countWords,
  DEFAULT_RISK_THRESHOLDS,
  formatDate,
  getRiskMeta,
} from "./formatters.js";

function toPdfSafeText(value = "") {
  return String(value ?? "")
    .replace(/\u2194/g, "<->")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2265/g, ">=")
    .replace(/\u2264/g, "<=")
    .replace(/\u00b7/g, "|")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff]/g, " ");
}

function getPdfRiskRgb(riskKey) {
  if (riskKey === "high") return [185, 28, 28];
  if (riskKey === "mid") return [146, 64, 14];
  return [22, 101, 52];
}

/**
 * Generates a selectable multi-page A4 jsPDF document for single or classroom batch reports.
 */
export function buildReportPdfDocument({
  report,
  activeReport,
  batchItems = [],
  thresholds = DEFAULT_RISK_THRESHOLDS,
}) {
  if (!activeReport) return null;

  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  const isTeacherBatch = report?.mode === "teachers" && batchItems.length > 0;
  const teacherName = batchItems[0]?.teacherName || report?.filenames?.[0] || "Teacher Reference";
  const headerTitle = isTeacherBatch
    ? `Classroom Report: ${teacherName}`
    : activeReport.fileName || "Assignment Analysis Report";
  const analyzedDate = formatDate(report?.analyzedAt || activeReport.analyzedAt);

  const ensureSpace = (neededMm = 12) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = 16;
      return true;
    }
    return false;
  };

  // Top indigo banner
  doc.setFillColor(79, 70, 229);
  doc.rect(0, 0, pageWidth, 26, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(toPdfSafeText("AssignCheck - Plagiarism & Reference Report"), margin, 11);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  const subtitleLines = doc.splitTextToSize(
    toPdfSafeText(`${headerTitle}  |  Analyzed: ${analyzedDate}`),
    contentWidth
  );
  doc.text(subtitleLines[0] || "", margin, 19);

  y = 34;

  // Classroom Batch Summary & Table (Teacher Mode)
  if (isTeacherBatch) {
    const metrics = computeTeacherBatchMetrics(batchItems, thresholds);
    doc.setTextColor(15, 17, 41);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.text(
      toPdfSafeText(
        `Classroom Batch Overview (${metrics.totalStudents} Student ${
          metrics.totalStudents === 1 ? "Submission" : "Submissions"
        })`
      ),
      margin,
      y
    );
    y += 5;

    const kpis = [
      { label: "Students", value: String(metrics.totalStudents) },
      { label: "Class Average", value: `${metrics.avgSim}%` },
      { label: `Flagged (>=${metrics.moderateMin}%)`, value: String(metrics.flagged) },
      { label: `Clean (<${metrics.moderateMin}%)`, value: String(metrics.clean) },
    ];
    const boxW = (contentWidth - 9) / 4;
    kpis.forEach((kpi, idx) => {
      const bx = margin + idx * (boxW + 3);
      doc.setFillColor(247, 248, 252);
      doc.setDrawColor(230, 232, 242);
      doc.roundedRect(bx, y, boxW, 16, 2, 2, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(91, 95, 128);
      doc.text(toPdfSafeText(kpi.label.toUpperCase()), bx + 3, y + 5.5);
      doc.setFontSize(12);
      doc.setTextColor(15, 17, 41);
      doc.text(toPdfSafeText(kpi.value), bx + 3, y + 12.5);
    });
    y += 22;

    const colWidths = [9, 54, 15, 14, 22, 16, 24, 28]; // sum = 182mm (contentWidth)
    const headers = ["#", "Student File", "Words", "Score", "Risk", "Matches", "Verdict", "Remarks"];

    const drawTableHeader = () => {
      doc.setFillColor(240, 241, 250);
      doc.rect(margin, y, contentWidth, 7.5, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(91, 95, 128);
      let cx = margin + 2;
      headers.forEach((h, i) => {
        doc.text(h, cx, y + 5.2);
        cx += colWidths[i];
      });
      y += 8.5;
    };

    ensureSpace(20);
    drawTableHeader();

    batchItems.forEach((item, idx) => {
      const score = Math.round(Number(item.roundedscore ?? item.similarity ?? 0));
      const risk = getRiskMeta(score, thresholds);
      const words = countWords(item.textB || "");
      const matchCount = Array.isArray(item.filesecondmatches) ? item.filesecondmatches.length : 0;
      const name = toPdfSafeText(item.studentName || item.filenames?.[1] || `Student ${idx + 1}`);
      const verdict = toPdfSafeText(item.verdict || "Pending");
      const remarks = toPdfSafeText(item.remarks || "-");

      const nameLines = doc.splitTextToSize(name, colWidths[1] - 3);
      const remarkLines = doc.splitTextToSize(remarks, colWidths[7] - 2);
      const verdictLines = doc.splitTextToSize(verdict, colWidths[6] - 2);
      const lineCount = Math.max(1, nameLines.length, remarkLines.length, verdictLines.length);
      const rowH = Math.max(7.5, lineCount * 4 + 3);

      if (ensureSpace(rowH + 4)) {
        drawTableHeader();
      }

      if (idx % 2 === 1) {
        doc.setFillColor(250, 251, 254);
        doc.rect(margin, y - 0.5, contentWidth, rowH, "F");
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.2);
      let cx = margin + 2;

      doc.setTextColor(91, 95, 128);
      doc.text(`#${idx + 1}`, cx, y + 4.5);
      cx += colWidths[0];

      doc.setTextColor(15, 17, 41);
      doc.setFont("helvetica", "bold");
      doc.text(nameLines, cx, y + 4.5);
      cx += colWidths[1];

      doc.setFont("helvetica", "normal");
      doc.text(String(words), cx, y + 4.5);
      cx += colWidths[2];

      doc.setFont("helvetica", "bold");
      doc.text(`${score}%`, cx, y + 4.5);
      cx += colWidths[3];

      const [r, g, b] = getPdfRiskRgb(risk.key);
      doc.setTextColor(r, g, b);
      doc.text(toPdfSafeText(risk.label), cx, y + 4.5);
      cx += colWidths[4];

      doc.setFont("helvetica", "normal");
      doc.setTextColor(45, 49, 96);
      doc.text(String(matchCount), cx, y + 4.5);
      cx += colWidths[5];

      doc.text(verdictLines, cx, y + 4.5);
      cx += colWidths[6];

      doc.text(remarkLines, cx, y + 4.5);

      doc.setDrawColor(230, 232, 242);
      doc.line(margin, y + rowH - 0.5, margin + contentWidth, y + rowH - 0.5);
      y += rowH;
    });

    y += 8;
  }

  // Active Comparison Details & Matched Phrases
  ensureSpace(34);
  const similarity = Math.round(Number(activeReport.similarity || 0));
  const riskMeta = getRiskMeta(similarity, thresholds);
  const gramSize = Number(activeReport.gramSize || 4);
  const docAName = toPdfSafeText(activeReport.filenames?.[0] || "Document A");
  const docBName = toPdfSafeText(activeReport.filenames?.[1] || "Document B");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(15, 17, 41);
  doc.text(toPdfSafeText(`Detailed Inspection: ${docAName} vs ${docBName}`), margin, y);
  y += 6;

  doc.setFillColor(247, 248, 252);
  doc.setDrawColor(230, 232, 242);
  doc.roundedRect(margin, y, contentWidth, 20, 2, 2, "FD");
  doc.setFontSize(9.5);
  doc.setFont("helvetica", "bold");
  doc.text(`Similarity Score: ${similarity}% (${toPdfSafeText(riskMeta.label)})`, margin + 4, y + 7);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(91, 95, 128);
  doc.text(
    toPdfSafeText(
      `Matched Sections: ${activeReport.matchingSections || 0}  |  Shared ${gramSize}-Grams: ${
        activeReport.similarWords || 0
      }  |  Longest Match: ${activeReport.longestMatchWords || 0} words  |  Words: ${(
        activeReport.words || 0
      ).toLocaleString()}`
    ),
    margin + 4,
    y + 14.5
  );
  y += 26;

  // Matched phrases excerpts
  const matches = Array.isArray(activeReport.filesecondmatches)
    ? activeReport.filesecondmatches
    : [];
  if (matches.length > 0) {
    ensureSpace(16);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(15, 17, 41);
    doc.text(`Matched Phrase Excerpts (${matches.length})`, margin, y);
    y += 5.5;

    matches.slice(0, 25).forEach((m, idx) => {
      const phraseText = toPdfSafeText(`${idx + 1}. "${m.phrase || ""}" (${m.length || 0} words)`);
      const wrapped = doc.splitTextToSize(phraseText, contentWidth - 6);
      const blockH = wrapped.length * 4.2 + 3;
      ensureSpace(blockH);
      doc.setFillColor(254, 249, 195);
      doc.roundedRect(margin, y - 0.5, contentWidth, blockH, 1.5, 1.5, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(133, 77, 14);
      doc.text(wrapped, margin + 3, y + 3.5);
      y += blockH + 2;
    });
    y += 4;
  }

  // Document text excerpts
  const renderTextSection = (heading, rawText) => {
    if (!rawText || !rawText.trim()) return;
    ensureSpace(18);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(79, 70, 229);
    doc.text(toPdfSafeText(heading), margin, y);
    y += 5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(45, 49, 96);
    const trimmed = toPdfSafeText(rawText).slice(0, 6000);
    const lines = doc.splitTextToSize(trimmed, contentWidth);
    lines.forEach((line) => {
      ensureSpace(5);
      doc.text(line, margin, y);
      y += 4.2;
    });
    y += 5;
  };

  renderTextSection(`Document 1: ${docAName}`, activeReport.textA);
  renderTextSection(`Document 2: ${docBName}`, activeReport.textB);

  // Page numbers footer
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(139, 144, 173);
    doc.text(`AssignCheck Report  |  Page ${p} of ${totalPages}`, margin, pageHeight - 7);
  }

  return doc;
}

export function downloadReportPdf(options = {}, customFilename = null) {
  const doc = buildReportPdfDocument(options);
  if (!doc) return false;
  const isTeacher = options.report?.mode === "teachers" && (options.batchItems?.length || 0) > 0;
  const baseSource = isTeacher
    ? options.batchItems?.[0]?.teacherName || options.report?.filenames?.[0] || "classroom_report"
    : options.activeReport?.fileName || "analysis_report";
  const safeBase = String(baseSource).replace(/[^\w.-]+/g, "_").slice(0, 42);
  doc.save(customFilename || `assigncheck_${safeBase || "report"}.pdf`);
  return true;
}
