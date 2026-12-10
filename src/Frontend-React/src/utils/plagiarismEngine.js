export function createChunksLinear(text, wordsPerChunk = 100) {
  const words = (text || '').trim().split(/\s+/);
  const totalWords = words.length;
  if (totalWords === 0 || words[0] === '') return [];

  const chunks = [];
  let chunkIndex = 0;

  for (let i = 0; i < totalWords; i += wordsPerChunk) {
    const chunkWords = words.slice(i, i + wordsPerChunk);
    chunks.push({
      chunkIndex,
      text: chunkWords.join(' '),
      wordCount: chunkWords.length,
    });
    chunkIndex++;
  }

  return chunks;
}

export function buildTheGrams(chunk, n = 4) {
  const text = typeof chunk === 'string' ? chunk : chunk?.text;
  if (!text) return [];

  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .trim()
    .split(/\s+/);

  const count = words.length - n + 1;
  if (count <= 0) return [];

  const grams = [];
  for (let i = 0; i < count; i++) {
    grams.push(words.slice(i, i + n).join(' '));
  }
  return grams;
}

export function calculateChunkPairSimilarity(chunksA, chunksB) {
  if (!chunksA?.length || !chunksB?.length) {
    return { similarity: 0, commonGrams: new Set() };
  }

  const commonGrams = new Set();
  let totalMaxSimilarity = 0;

  for (let i = 0; i < chunksA.length; i++) {
    let maxSim = 0;
    const setA = new Set(chunksA[i].grams || []);
    if (setA.size === 0) continue;

    for (let j = 0; j < chunksB.length; j++) {
      const setB = new Set(chunksB[j].grams || []);
      if (setB.size === 0) continue;

      let intersection = 0;
      for (const g of setA) {
        if (setB.has(g)) {
          commonGrams.add(g);
          intersection++;
        }
      }

      const unionSize = setA.size + setB.size - intersection;
      const sim = unionSize > 0 ? intersection / unionSize : 0;
      if (sim > maxSim) maxSim = sim;
    }

    totalMaxSimilarity += maxSim;
  }

  const similarity = chunksA.length > 0 ? (totalMaxSimilarity / chunksA.length) * 100 : 0;
  return { similarity, commonGrams };
}

export function reconstructMatchesFromGrams(text, commonGramsSet, n = 4) {
  if (!text || !commonGramsSet || commonGramsSet.size === 0) return [];

  const rawWords = text.trim().split(/\s+/);
  const normWords = rawWords.map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, ''));

  const intervals = [];
  for (let i = 0; i <= normWords.length - n; i++) {
    const gram = normWords.slice(i, i + n).join(' ').trim().replace(/\s+/g, ' ');
    if (gram && commonGramsSet.has(gram)) {
      intervals.push({ startIndex: i, endIndex: i + n });
    }
  }

  if (intervals.length === 0) return [];

  intervals.sort((a, b) => a.startIndex - b.startIndex);
  const merged = [{ ...intervals[0] }];
  for (let i = 1; i < intervals.length; i++) {
    const last = merged[merged.length - 1];
    if (intervals[i].startIndex <= last.endIndex) {
      last.endIndex = Math.max(last.endIndex, intervals[i].endIndex);
    } else {
      merged.push({ ...intervals[i] });
    }
  }

  return merged.map((m) => ({
    ...m,
    phrase: rawWords.slice(m.startIndex, m.endIndex).join(' '),
  }));
}

export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function formatTextToParagraphs(text) {
  const lines = String(text || '').split(/\n+/);
  let result = '';
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim().length > 0) {
      result += `<p>${lines[i]}</p>`;
    }
  }
  return result;
}

export function highlightMatchesInText(text, matchedPhrases) {
  const safeText = escapeHtml(text);
  if (!safeText || !matchedPhrases || matchedPhrases.length === 0) {
    return formatTextToParagraphs(safeText);
  }

  const words = [];
  const regex = /\S+/g;
  let match;
  while ((match = regex.exec(safeText)) !== null) {
    words.push({ start: match.index, end: match.index + match[0].length });
  }

  const intervals = [];
  for (const phraseInfo of matchedPhrases) {
    const startIdx = phraseInfo.startIndex;
    const endIdx = phraseInfo.endIndex;
    if (startIdx >= 0 && endIdx <= words.length && startIdx < endIdx) {
      intervals.push({ start: words[startIdx].start, end: words[endIdx - 1].end });
    }
  }

  intervals.sort((a, b) => a.start - b.start);
  const merged = [];
  for (const iv of intervals) {
    if (merged.length === 0) {
      merged.push({ ...iv });
    } else {
      const last = merged[merged.length - 1];
      if (iv.start <= last.end) {
        last.end = Math.max(last.end, iv.end);
      } else {
        merged.push({ ...iv });
      }
    }
  }

  let result = '';
  let cursor = 0;
  for (const iv of merged) {
    result += safeText.substring(cursor, iv.start);
    result += `<mark class="highlight-match">${safeText.substring(iv.start, iv.end)}</mark>`;
    cursor = iv.end;
  }
  result += safeText.substring(cursor);

  return formatTextToParagraphs(result);
}

export function getFileType(filename) {
  const ext = (filename || '').split('.').pop().toLowerCase();
  const types = {
    pdf: { label: 'PDF', color: '--danger', icon: 'pdf' },
    docx: { label: 'DOCX', color: '--s1', icon: 'docx' },
    doc: { label: 'DOC', color: '--s1', icon: 'docx' },
    pptx: { label: 'PPTX', color: '--warn', icon: 'pptx' },
    ppt: { label: 'PPT', color: '--warn', icon: 'pptx' },
    txt: { label: 'TXT', color: '--good', icon: 'txt' },
  };
  return types[ext] || { label: 'FILE', color: '--muted', icon: 'txt' };
}

export function formatFileSize(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '0 B';
  if (num >= 1048576) return `${(num / 1048576).toFixed(1)} MB`;
  if (num >= 1024) return `${Math.round(num / 1024)} KB`;
  return `${Math.round(num)} B`;
}

