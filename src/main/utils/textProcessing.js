// src/main/utils/textProcessing.js
// Text processing utilities

/**
 * Normalize text by removing null characters and normalizing line endings
 * @param {string} text - Text to normalize
 * @returns {string} Normalized text
 */
function normalizeContextText(text) {
  return typeof text === 'string'
    ? text.replace(/\u0000/g, '').replace(/\r\n?/g, '\n').trim()
    : '';
}

/**
 * Split paragraph into sentences
 * @param {string} paragraph - Paragraph text
 * @returns {string[]} Array of sentences
 */
function splitIntoSentences(paragraph) {
  if (!paragraph) return [];
  const cleaned = paragraph.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const matches = cleaned.match(/[^.!?]+[.!?]+|\S+$/g);
  return matches ? matches.map((s) => s.trim()).filter(Boolean) : [cleaned];
}

/**
 * Chunk class context text into smaller segments with overlap
 * @param {string} text - Text to chunk
 * @param {Object} options - Chunking options
 * @param {number} options.maxChars - Maximum characters per chunk (default: 900)
 * @param {number} options.minChars - Minimum characters per chunk (default: 300)
 * @param {number} options.overlapSentences - Number of sentences to overlap (default: 2)
 * @returns {string[]} Array of text chunks
 */
function chunkClassContextText(text, options = {}) {
  const maxChars = options.maxChars ?? 900;
  const minChars = options.minChars ?? 300;
  const overlapSentences = options.overlapSentences ?? 2;

  const normalized = normalizeContextText(text);
  if (!normalized) return [];

  const paragraphs = normalized.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const sentences = [];
  paragraphs.forEach((paragraph) => {
    const parts = splitIntoSentences(paragraph);
    if (parts.length === 0) return;
    parts.forEach((part) => sentences.push(part));
  });

  const chunks = [];
  let currentSentences = [];

  const joinSentences = (arr) => arr.join(' ').replace(/\s+/g, ' ').trim();
  const pushChunk = (arr) => {
    const joined = joinSentences(arr);
    if (joined) chunks.push(joined);
  };

  for (const sentence of sentences) {
    const clean = sentence.trim();
    if (!clean) continue;

    if (clean.length > maxChars) {
      const words = clean.split(/\s+/);
      let buffer = [];
      for (const word of words) {
        const candidate = buffer.length ? `${buffer.join(' ')} ${word}` : word;
        if (candidate.length > maxChars && buffer.length) {
          pushChunk(buffer);
          buffer = overlapSentences ? buffer.slice(-overlapSentences) : [];
          if (buffer.length) {
            const fallback = joinSentences(buffer);
            if (fallback.length > maxChars) buffer = [];
          }
        }
        buffer.push(word);
      }
      if (buffer.length) {
        const joined = buffer.join(' ');
        if (joined.length > maxChars) {
          pushChunk([joined]);
        } else {
          if (joinSentences([...currentSentences, joined]).length > maxChars && joinSentences(currentSentences).length >= minChars) {
            pushChunk(currentSentences);
            currentSentences = overlapSentences ? currentSentences.slice(-overlapSentences) : [];
          }
          currentSentences.push(joined);
        }
      }
      continue;
    }

    const candidate = joinSentences([...currentSentences, clean]);
    if (candidate.length > maxChars && joinSentences(currentSentences).length >= minChars) {
      pushChunk(currentSentences);
      currentSentences = overlapSentences ? currentSentences.slice(-overlapSentences) : [];
    }
    currentSentences.push(clean);
  }

  if (currentSentences.length) {
    pushChunk(currentSentences);
  }

  return chunks;
}

module.exports = {
  normalizeContextText,
  splitIntoSentences,
  chunkClassContextText,
};
