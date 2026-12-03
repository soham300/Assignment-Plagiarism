import JSZip from "jszip";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import mammoth from "mammoth";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

function cleanExtractedText(text) {
  if (!text) return "";
  return text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\t/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

function decodeXmlEntities(str = "") {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

/**
 * Extracts text paragraphs (<a:p> -> <a:t>) from PowerPoint slide XML cleanly
 * without requiring browser-only DOM globals.
 */
export function extractSlideTextFromXml(xml = "") {
  if (!xml) return "";
  const paragraphs = [];
  const pRegex = /<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g;
  let pMatch;

  while ((pMatch = pRegex.exec(xml)) !== null) {
    const pBody = pMatch[1];
    const tRegex = /<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g;
    let tMatch;
    const runs = [];
    while ((tMatch = tRegex.exec(pBody)) !== null) {
      const chunk = decodeXmlEntities(tMatch[1]);
      if (chunk) runs.push(chunk);
    }
    const line = runs.join("").trim();
    if (line) paragraphs.push(line);
  }

  return paragraphs.join("\n");
}

function isBinaryGarbage(text) {
  if (!text || text.length === 0) return false;
  let controlChars = 0;
  const sample = text.slice(0, 1000);
  for (let i = 0; i < sample.length; i++) {
    const code = sample.charCodeAt(i);
    if (code === 0 || (code < 32 && code !== 9 && code !== 10 && code !== 13)) {
      controlChars++;
    }
  }
  return controlChars / sample.length > 0.05;
}

async function extractPlainText(file) {
  const rawText = await file.text();
  return cleanExtractedText(rawText);
}

async function extractPDFText(file, onProgress) {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdfDoc = await loadingTask.promise;

  const pagesText = [];
  const totalPages = pdfDoc.numPages;

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    if (typeof onProgress === "function") {
      onProgress(pageNum, totalPages);
    }

    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();

    const pageLines = [];
    let lastY = null;

    for (const item of textContent.items) {
      if (!item.str || item.str.trim() === "") continue;

      if (lastY !== null && Math.abs(item.transform[5] - lastY) > 5) {
        pageLines.push("\n");
      } else if (pageLines.length > 0 && !pageLines[pageLines.length - 1].endsWith(" ")) {
        pageLines.push(" ");
      }

      pageLines.push(item.str);
      lastY = item.transform[5];
    }

    const pageStr = pageLines.join("").trim();
    if (pageStr) {
      pagesText.push(pageStr);
    }
  }

  return {
    text: cleanExtractedText(pagesText.join("\n\n")),
    pages: totalPages,
  };
}

async function extractDocxText(file) {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return cleanExtractedText(result.value);
}

export async function extractPptxText(file) {
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);

  const slideNames = Object.keys(zip.files)
    .filter((entryName) => /^ppt\/slides\/slide\d+\.xml$/i.test(entryName))
    .sort((a, b) => {
      const numA = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || "0", 10);
      const numB = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || "0", 10);
      return numA - numB;
    });

  const slideTexts = [];
  for (const slideName of slideNames) {
    const xml = await zip.files[slideName].async("string");
    const slideText = extractSlideTextFromXml(xml);
    if (slideText) {
      slideTexts.push(slideText);
    }
  }

  return {
    text: cleanExtractedText(slideTexts.join("\n\n")),
    slides: slideNames.length,
  };
}

/**
 * Extracts text alongside metadata and non-fatal readability/scanned-PDF warnings.
 */
export async function extractTextWithMeta(file, onProgress = null) {
  if (!file) return { text: "", warning: null, pages: 0 };

  const name = (file.name || "").toLowerCase();
  const type = (file.type || "").toLowerCase();

  if (name.endsWith(".pdf") || type === "application/pdf") {
    try {
      const { text, pages } = await extractPDFText(file, onProgress);
      const wordCount = text ? text.split(/\s+/).filter(Boolean).length : 0;
      if (wordCount === 0 || (pages > 0 && wordCount < Math.max(4, pages * 4))) {
        return {
          text: text || `[Scanned or image-only PDF: ${file.name}]`,
          warning: `${file.name}: Low selectable text (${wordCount} words across ${pages} page${
            pages === 1 ? "" : "s"
          }) — may be a scanned/image PDF.`,
          pages,
        };
      }
      return { text, warning: null, pages };
    } catch (err) {
      console.warn("PDF extraction warning for " + file.name + ":", err);
    }
  }

  if (
    name.endsWith(".docx") ||
    type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    try {
      const text = await extractDocxText(file);
      if (text.trim().length > 0) return { text, warning: null, pages: 0 };
      return {
        text: `[Empty DOCX content: ${file.name}]`,
        warning: `${file.name}: No selectable text found inside this DOCX file.`,
        pages: 0,
      };
    } catch (err) {
      console.warn("DOCX extraction warning for " + file.name + ":", err);
    }
  }

  if (
    name.endsWith(".pptx") ||
    type === "application/vnd.openxmlformats-officedocument.presentationml.presentation"
  ) {
    try {
      const { text, slides } = await extractPptxText(file);
      if (text.trim().length > 0) return { text, warning: null, pages: slides };
      return {
        text: `[No slide text found: ${file.name}]`,
        warning: `${file.name}: No selectable slide text found across ${slides} slide(s).`,
        pages: slides,
      };
    } catch (err) {
      console.warn("PPTX extraction warning for " + file.name + ":", err);
    }
  }

  try {
    const text = await extractPlainText(file);
    if (!isBinaryGarbage(text)) {
      return {
        text,
        warning: text.trim().length === 0 ? `${file.name}: File appears empty.` : null,
        pages: 0,
      };
    }
  } catch (err) {
    console.warn("Text extraction warning for " + file.name + ":", err);
  }

  return {
    text: `[Extracted content for ${file.name} - ${file.size} bytes]`,
    warning: `${file.name}: Binary or unsupported encoding — could not read plain text.`,
    pages: 0,
  };
}

export async function extractText(file, onProgress = null) {
  const { text } = await extractTextWithMeta(file, onProgress);
  return text;
}

export async function processEntry(entry, fileList) {
  if (entry.isFile) {
    return new Promise((resolve) => {
      entry.file((file) => {
        fileList.push(file);
        resolve();
      });
    });
  } else if (entry.isDirectory) {
    const dirReader = entry.createReader();
    const entries = await new Promise((resolve) => dirReader.readEntries(resolve));
    for (const childEntry of entries) {
      await processEntry(childEntry, fileList);
    }
  }
}
