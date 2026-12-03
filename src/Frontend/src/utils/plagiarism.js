/**
 * Plagiarism chunking, 4-gram Jaccard comparison, match reconstruction,
 * and React-safe highlight segmentation.
 */

export function createChunksLinear(text, wordsPerChunk = 100, overlapWords = 0) {
  if (!text || !text.trim()) return [];
  const words = text.trim().split(/\s+/);
  const totalWords = words.length;

  if (totalWords === 0 || words[0] === "") return [];

  const safeOverlap = Math.max(0, Math.min(wordsPerChunk - 1, Number(overlapWords) || 0));
  const step = Math.max(1, wordsPerChunk - safeOverlap);

  const chunks = [];
  let chunkIndex = 0;

  for (let i = 0; i < totalWords; i += step) {
    const chunkWords = words.slice(i, i + wordsPerChunk);
    chunks.push({
      chunkIndex,
      text: chunkWords.join(" "),
      wordCount: chunkWords.length,
    });
    chunkIndex++;
    if (i + wordsPerChunk >= totalWords) break;
  }

  return chunks;
}

/**
 * Applies optional academic exclusions (quotes, bibliography/references) before chunking.
 */
export function preprocessTextForComparison(text = "", options = {}) {
  if (!text) return "";
  let processed = String(text);

  if (options.ignoreBibliography) {
    const bibMatch = processed.match(
      /\n[ \t]*(references|bibliography|works cited|citations)[ \t]*:?[ \t]*(?:\n|$)/i
    );
    if (bibMatch && typeof bibMatch.index === "number" && bibMatch.index > 40) {
      processed = processed.slice(0, bibMatch.index);
    }
  }

  if (options.ignoreQuotes) {
    processed = processed
      .replace(/"[^"\n]{2,500}"/g, " ")
      .replace(/\u201c[^\u201d\n]{2,500}\u201d/g, " ");
  }

  return processed.replace(/[ \t]{2,}/g, " ").trim();
}

export function buildthegrams(chunk, n = 4) {
  const text = typeof chunk === "string" ? chunk : chunk?.text;
  if (!text) return [];

  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const noofgrams = words.length - n + 1;
  if (noofgrams <= 0) return [];

  const grams = [];
  for (let i = 0; i < noofgrams; i++) {
    grams.push(words.slice(i, i + n).join(" "));
  }
  return grams;
}

export function buildExcludedGramSet(templateText = "", gramSize = 4) {
  if (!templateText || !templateText.trim()) return new Set();
  return new Set(buildthegrams(templateText, gramSize));
}

export function compareChunksJaccard(chunksA, chunksB, excludedGramsSet = null) {
  if (!Array.isArray(chunksA) || !Array.isArray(chunksB)) {
    return { score: 0, commonGrams: new Set(), chunkScores: [] };
  }

  const firstLength = chunksA.length;
  const secondLength = chunksB.length;
  if (firstLength === 0 || secondLength === 0) {
    return { score: 0, commonGrams: new Set(), chunkScores: new Array(firstLength).fill(0) };
  }

  const excluded =
    excludedGramsSet instanceof Set
      ? excludedGramsSet
      : Array.isArray(excludedGramsSet)
      ? new Set(excludedGramsSet)
      : null;

  const filterSet = (grams) => {
    const s = new Set();
    for (const g of grams || []) {
      if (!excluded || !excluded.has(g)) s.add(g);
    }
    return s;
  };

  const setsB = chunksB.map((c) => filterSet(c.grams));
  const commonGrams = new Set();
  const chunkScores = new Array(firstLength).fill(0);
  let totalMaxSimilarity = 0;

  for (let i = 0; i < firstLength; i++) {
    let similarity = 0;
    const firstSet = filterSet(chunksA[i].grams);

    for (let j = 0; j < secondLength; j++) {
      const secondSet = setsB[j];
      if (firstSet.size === 0 || secondSet.size === 0) continue;

      let intersectionCount = 0;
      for (const gram of firstSet) {
        if (secondSet.has(gram)) {
          commonGrams.add(gram);
          intersectionCount++;
        }
      }

      const unionSize = firstSet.size + secondSet.size - intersectionCount;
      const similarityValue = unionSize > 0 ? intersectionCount / unionSize : 0;
      similarity = Math.max(similarityValue, similarity);
    }

    chunkScores[i] = Math.min(100, Math.max(0, Math.round(similarity * 100)));
    totalMaxSimilarity += similarity;
  }

  const score = (totalMaxSimilarity / firstLength) * 100;
  return { score, commonGrams, chunkScores };
}

/**
 * Computes linear 100-word chunks with optional word overlap and prebuilt n-gram sets.
 */
export function buildChunkedDoc(text, wordsPerChunk = 100, gramSize = 4, overlapWords = 0) {
  return createChunksLinear(text, wordsPerChunk, overlapWords).map((c) => ({
    ...c,
    grams: buildthegrams(c, gramSize),
  }));
}

/**
 * Computes per-chunk similarity percentages for textA vs textB lazily (for legacy saved runs).
 */
export function computeChunkScoresFromTexts(
  textA,
  textB,
  gramSize = 4,
  overlapWords = 0,
  excludedGramsSet = null
) {
  if (!textA || !textB) return [];
  const chunksA = buildChunkedDoc(textA, 100, gramSize, overlapWords);
  const chunksB = buildChunkedDoc(textB, 100, gramSize, overlapWords);
  return compareChunksJaccard(chunksA, chunksB, excludedGramsSet).chunkScores;
}

/**
 * Full comparison between two raw documents (supports custom sensitivity & exclusions).
 */
export function compareTwoTexts(nameA, textA, nameB, textB, options = {}) {
  const gramSize = Number(options.gramSize) || 4;
  const overlapWords = Number(options.overlapWords) || 0;
  const cleanA = preprocessTextForComparison(textA, options);
  const cleanB = preprocessTextForComparison(textB, options);
  const excludedGrams = options.templateGramsSet || null;

  const chunksA = buildChunkedDoc(cleanA, 100, gramSize, overlapWords);
  const chunksB = buildChunkedDoc(cleanB, 100, gramSize, overlapWords);
  const { score, commonGrams, chunkScores } = compareChunksJaccard(chunksA, chunksB, excludedGrams);
  const { matchesA, matchesB } = reconstructMatchesFromGrams(
    textA,
    textB,
    commonGrams,
    gramSize
  );

  return {
    filenames: [nameA, nameB],
    filefirstmatches: matchesA,
    filesecondmatches: matchesB,
    commonGramsSet: Array.from(commonGrams),
    similarwords: commonGrams.size,
    roundedscore: Math.min(100, Math.max(0, Math.round(score))),
    chunkScores,
    gramSize,
    textA,
    textB,
    chunkCountA: chunksA.length,
    chunkCountB: chunksB.length,
  };
}

/**
 * Computes an N x N pairwise similarity matrix across student submissions in a teacher batch.
 */
export function computePeerCrossMatrix(items = [], options = {}) {
  const gramSize = Number(options.gramSize) || 4;
  const overlapWords = Number(options.overlapWords) || 0;
  const excludedGrams = options.templateGramsSet || null;

  const docs = items.map((item, idx) => {
    const name = item.studentName || item.filenames?.[1] || `Student ${idx + 1}`;
    const text = item.textB || "";
    const clean = preprocessTextForComparison(text, options);
    return {
      idx,
      name,
      text,
      chunks: buildChunkedDoc(clean, 100, gramSize, overlapWords),
    };
  });

  const n = docs.length;
  const matrix = Array.from({ length: n }, () => new Array(n).fill(0));
  const pairs = [];

  for (let i = 0; i < n; i++) {
    matrix[i][i] = 100;
    for (let j = i + 1; j < n; j++) {
      const { score, commonGrams } = compareChunksJaccard(
        docs[i].chunks,
        docs[j].chunks,
        excludedGrams
      );
      const rounded = Math.min(100, Math.max(0, Math.round(score)));
      matrix[i][j] = rounded;
      matrix[j][i] = rounded;
      pairs.push({
        i,
        j,
        nameA: docs[i].name,
        nameB: docs[j].name,
        score: rounded,
        sharedGrams: commonGrams.size,
      });
    }
  }

  pairs.sort((a, b) => b.score - a.score);
  return {
    names: docs.map((d) => d.name),
    matrix,
    pairs,
  };
}

export function reconstructMatchesFromGrams(textA, textB, commonGramsSet, gramSize = 4) {
  if (!textA || !textB) return { matchesA: [], matchesB: [] };

  const wordsA = textA.trim().split(/\s+/);
  const wordsB = textB.trim().split(/\s+/);

  const cleanA = wordsA.map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const cleanB = wordsB.map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, ""));

  const normalizedGrams = new Set();
  if (commonGramsSet instanceof Set || Array.isArray(commonGramsSet)) {
    commonGramsSet.forEach((item) => {
      const str = Array.isArray(item) ? item.join(" ") : String(item).trim().toLowerCase();
      if (str) normalizedGrams.add(str);
    });
  }

  const mapB = new Map();
  for (let j = 0; j <= cleanB.length - gramSize; j++) {
    const gramB = cleanB.slice(j, j + gramSize).join(" ");
    if (!gramB || gramB.includes("  ")) continue;
    if (!mapB.has(gramB)) mapB.set(gramB, []);
    mapB.get(gramB).push(j);
  }

  const visitedA = new Array(wordsA.length).fill(false);
  const visitedB = new Array(wordsB.length).fill(false);
  const matchesA = [];
  const matchesB = [];

  for (let i = 0; i <= cleanA.length - gramSize; i++) {
    if (visitedA[i]) continue;

    const currentGram = cleanA.slice(i, i + gramSize).join(" ");

    if (normalizedGrams.has(currentGram) && mapB.has(currentGram)) {
      const matchIndicesB = mapB.get(currentGram);
      let bestK = 0;
      let bestBIndex = -1;

      for (const j of matchIndicesB) {
        let k = 0;
        while (
          i + k < cleanA.length &&
          j + k < cleanB.length &&
          cleanA[i + k] !== "" &&
          cleanA[i + k] === cleanB[j + k]
        ) {
          k++;
        }
        if (k > bestK) {
          bestK = k;
          bestBIndex = j;
        }
      }

      if (bestK >= gramSize) {
        let isBVisited = false;
        for (let v = bestBIndex; v < bestBIndex + bestK; v++) {
          if (visitedB[v]) {
            isBVisited = true;
            break;
          }
        }

        if (!isBVisited) {
          for (let v = i; v < i + bestK; v++) visitedA[v] = true;
          for (let v = bestBIndex; v < bestBIndex + bestK; v++) visitedB[v] = true;

          matchesA.push({
            phrase: wordsA.slice(i, i + bestK).join(" "),
            startIndex: i,
            endIndex: i + bestK,
            length: bestK,
          });
          matchesB.push({
            phrase: wordsB.slice(bestBIndex, bestBIndex + bestK).join(" "),
            startIndex: bestBIndex,
            endIndex: bestBIndex + bestK,
            length: bestK,
          });
        }
        i += bestK - 1;
      }
    }
  }

  return { matchesA, matchesB };
}

/**
 * Converts raw text + word-interval matches into safe paragraph segment lists
 * for React rendering without innerHTML.
 */
export function buildHighlightedParagraphsFromMatches(text, matchedPhrases = []) {
  if (!text || !text.trim()) {
    return [[{ text: "No content extracted.", isMatch: false }]];
  }

  if (!Array.isArray(matchedPhrases) || matchedPhrases.length === 0) {
    return text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => [{ text: line, isMatch: false }]);
  }

  const words = [];
  const regex = /\S+/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    words.push({
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  const intervals = [];
  for (const phraseInfo of matchedPhrases) {
    const startWordIdx = phraseInfo.startIndex;
    const endWordIdx = phraseInfo.endIndex;
    if (startWordIdx >= 0 && endWordIdx <= words.length && startWordIdx < endWordIdx) {
      intervals.push({
        start: words[startWordIdx].start,
        end: words[endWordIdx - 1].end,
      });
    }
  }

  intervals.sort((a, b) => a.start - b.start);
  const merged = [];
  for (const interval of intervals) {
    if (merged.length === 0) {
      merged.push({ ...interval });
    } else {
      const last = merged[merged.length - 1];
      if (interval.start <= last.end) {
        last.end = Math.max(last.end, interval.end);
      } else {
        merged.push({ ...interval });
      }
    }
  }

  // Split into raw chunks with isMatch flags, then split by newlines into paragraphs
  const chunks = [];
  let cursor = 0;

  for (const interval of merged) {
    if (interval.start > cursor) {
      chunks.push({ text: text.slice(cursor, interval.start), isMatch: false });
    }
    chunks.push({
      text: text.slice(interval.start, interval.end),
      isMatch: true,
    });
    cursor = interval.end;
  }

  if (cursor < text.length) {
    chunks.push({ text: text.slice(cursor), isMatch: false });
  }

  return assignMatchIndices(splitChunksIntoParagraphs(chunks));
}

/**
 * Sliding 4-gram match highlighter returning React-safe paragraphs + match indices.
 */
export function buildHighlightedParagraphsFromGrams(text, matchingGramsSet, gramSize = 4) {
  if (!text || !text.trim()) {
    return [[{ text: "No content extracted.", isMatch: false }]];
  }

  const safeGramSize = Math.max(2, Number(gramSize) || 4);
  const gramSet =
    matchingGramsSet instanceof Set
      ? matchingGramsSet
      : new Set(Array.isArray(matchingGramsSet) ? matchingGramsSet : []);

  if (gramSet.size === 0) {
    return text
      .split(/\n+/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => [{ text: p, isMatch: false }]);
  }

  const paragraphs = text.split(/\n+/);
  const result = [];

  for (const rawPara of paragraphs) {
    const para = rawPara.trim();
    if (!para) continue;

    const words = para.split(/\s+/);
    if (words.length < safeGramSize) {
      result.push([{ text: para, isMatch: false }]);
      continue;
    }

    const isMatched = new Array(words.length).fill(false);
    for (let i = 0; i <= words.length - safeGramSize; i++) {
      const gram = words
        .slice(i, i + safeGramSize)
        .map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, ""))
        .join(" ");
      if (gramSet.has(gram)) {
        for (let offset = 0; offset < safeGramSize; offset++) {
          isMatched[i + offset] = true;
        }
      }
    }

    const segments = [];
    let buffer = [];
    let currentState = isMatched[0];

    for (let i = 0; i < words.length; i++) {
      if (isMatched[i] !== currentState) {
        if (currentState) {
          segments.push({ text: buffer.join(" "), isMatch: true });
          segments.push({ text: " ", isMatch: false });
        } else {
          segments.push({ text: buffer.join(" ") + " ", isMatch: false });
        }
        buffer = [words[i]];
        currentState = isMatched[i];
      } else {
        buffer.push(words[i]);
      }
    }

    if (buffer.length > 0) {
      segments.push({
        text: buffer.join(" "),
        isMatch: currentState,
      });
    }

    result.push(segments);
  }

  return assignMatchIndices(
    result.length > 0 ? result : [[{ text: "No content extracted.", isMatch: false }]]
  );
}

function assignMatchIndices(paragraphs) {
  let idx = 0;
  return paragraphs.map((para) =>
    para.map((seg) => (seg.isMatch ? { ...seg, matchIdx: idx++ } : seg))
  );
}

function splitChunksIntoParagraphs(chunks) {
  const paragraphs = [[]];

  for (const chunk of chunks) {
    const parts = chunk.text.split(/\n+/);
    parts.forEach((part, index) => {
      if (index > 0) {
        paragraphs.push([]);
      }
      if (part.length > 0) {
        paragraphs[paragraphs.length - 1].push({
          ...chunk,
          text: part,
        });
      }
    });
  }

  const nonEmpty = paragraphs.filter((p) => p.some((seg) => seg.text.trim().length > 0));
  return nonEmpty.length > 0 ? nonEmpty : [[{ text: "No content extracted.", isMatch: false }]];
}
