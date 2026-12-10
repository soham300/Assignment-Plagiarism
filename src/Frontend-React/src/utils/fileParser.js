import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';

if (pdfjsLib?.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}

function cleanExtractedText(text) {
  if (!text) return '';
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .trim();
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
    if (typeof onProgress === 'function') {
      onProgress(pageNum, totalPages);
    }

    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();

    const pageLines = [];
    let lastY = null;

    for (const item of textContent.items) {
      if (!item.str || item.str.trim() === '') continue;

      if (lastY !== null && Math.abs(item.transform[5] - lastY) > 5) {
        pageLines.push('\n');
      } else if (pageLines.length > 0 && !pageLines[pageLines.length - 1].endsWith(' ')) {
        pageLines.push(' ');
      }

      pageLines.push(item.str);
      lastY = item.transform[5];
    }

    const pageStr = pageLines.join('').trim();
    if (pageStr) {
      pagesText.push(pageStr);
    }
  }

  return cleanExtractedText(pagesText.join('\n\n'));
}

async function extractDocxText(file) {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return cleanExtractedText(result.value);
}

export async function extractText(file, onProgress = null) {
  if (!file) return '';

  const name = (file.name || '').toLowerCase();
  const type = (file.type || '').toLowerCase();

  if (name.endsWith('.pdf') || type === 'application/pdf') {
    try {
      const text = await extractPDFText(file, onProgress);
      if (text.trim().length > 0) return text;
    } catch (err) {
      console.warn('PDF extraction warning for ' + file.name + ':', err);
    }
  }

  if (
    name.endsWith('.docx') ||
    type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    try {
      const text = await extractDocxText(file);
      if (text.trim().length > 0) return text;
    } catch (err) {
      console.warn('DOCX extraction warning for ' + file.name + ':', err);
    }
  }

  try {
    const rawText = await extractPlainText(file);
    if (!isBinaryGarbage(rawText)) {
      return rawText;
    }
  } catch (err) {
    console.warn('Text fallback failed for ' + file.name + ':', err);
  }

  return '';
}

export async function processEntry(entry, fileList) {
  if (entry.isFile) {
    return new Promise((resolve) => {
      entry.file((file) => {
        fileList.push(file);
        resolve();
      });
    });
  }
  if (entry.isDirectory) {
    const dirReader = entry.createReader();
    const entries = await new Promise((resolve) => dirReader.readEntries(resolve));
    for (const childEntry of entries) {
      await processEntry(childEntry, fileList);
    }
  }
}

export async function extractFilesFromDataTransfer(dataTransfer) {
  const items = Array.from(dataTransfer?.items || []);
  const collected = [];

  if (items.length > 0 && typeof items[0].webkitGetAsEntry === 'function') {
    for (const item of items) {
      const entry = item.webkitGetAsEntry();
      if (entry) {
        await processEntry(entry, collected);
      }
    }
  }

  if (collected.length === 0 && dataTransfer?.files?.length) {
    return Array.from(dataTransfer.files);
  }

  return collected;
}

