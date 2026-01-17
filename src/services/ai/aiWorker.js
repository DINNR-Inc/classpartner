// src/services/ai/aiWorker.js
const { parentPort, workerData } = require('node:worker_threads');
const { createProvider } = require('./providers/providerFactory');

const DEFAULT_GLOBAL_GUIDELINES =
  'Summarise the lecture in clear sections: recap previous material, key concepts, demonstrations, and next steps. Highlight equations or definitions explicitly and list action items.';
const DEFAULT_LOST_RECAP_SYSTEM_PROMPT =
  'You are a patient tutor. Explain concepts clearly, avoid jargon unless defined, and keep steps small. Write for an 8th–10th grade reader unless higher rigor is required.';

// Ensure fetch in worker (Electron on older Node)
if (typeof fetch === 'undefined') {
  globalThis.fetch = require('node-fetch'); // npm i node-fetch@2
}

/* -------------------- STATE (declare FIRST) -------------------- */
const state = {
  // transcript & indexing
  segments: [],                 // { id, text, startMs, endMs }
  vectors: [],                  // Float32Array[] aligned to segments
  normCache: [],                // number[] norms for cosine
  contextSegments: [],          // seeded reference notes for this session
  embedDisabledUntil: 0,        // backoff for embeddings

  // session tracking
  currentSessionId: null,
  currentClassId: null,
  sessionStartTime: null,           // track session start for relative timestamp calculation
  firstSummaryOfSession: true,      // track if this is the first summary of the session

  // summarization cadence
  lastSummaryAt: 0,
  summaryWindowMs: workerData?.summaryWindowMs ?? 60_000,
  minSummarizeEveryMs: workerData?.minSummarizeEveryMs ?? 12_000,

  // providers
  provider: null,               // embeddings provider (Xenova)
  llmPrimary: null,             // OpenAI (default)
  llmBackup: null,              // OpenRouter fallback
  llmDisabledUntil: 0,          // backoff for primary LLM
  llmLastThrottleLogAt: 0,

  // re-ranker (cross-encoder)
  reranker: null,               // Cross-encoder model for re-ranking
  rerankerLoading: null,        // Promise to avoid concurrent loads

  modelContext: {
    globalGuidelines: DEFAULT_GLOBAL_GUIDELINES,
    includeActionItems: true,
    emphasiseKeyTerms: true,
    classContexts: {},
  },
};

const pendingPrimerRequests = new Map();
const pendingClassSearchRequests = new Map();
const GLOBAL_CONTEXT_CLASS_ID = '__global__';

/* -------------------- HELPERS -------------------- */
function post(type, payload) { parentPort.postMessage({ type, payload }); }
function now() { return Date.now(); }
function dot(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
function norm(v) { let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * v[i]; return Math.sqrt(s); }
function cosineSim(a, b, nb) { const na = norm(a); return (na && nb) ? dot(a, b) / (na * nb) : 0; }

function fmtTs(ms) {
  if (ms == null) return '--:--';
  const s = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(s / 60).toString().padStart(2, '0');
  const r = (s % 60).toString().padStart(2, '0');
  return `${m}:${r}`;
}

/* -------------------- BM25-LIKE KEYWORD SCORING -------------------- */
// Simple tokenizer for BM25
function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ') // Remove punctuation
    .split(/\s+/)
    .filter(token => token.length > 2); // Filter out very short tokens
}

// Calculate BM25-like score for a document given query terms
function bm25Score(queryTerms, docText, avgDocLength, k1 = 1.5, b = 0.75) {
  const docTokens = tokenize(docText);
  const docLength = docTokens.length;

  if (docLength === 0) return 0;

  // Term frequency map for document
  const termFreq = new Map();
  for (const token of docTokens) {
    termFreq.set(token, (termFreq.get(token) || 0) + 1);
  }

  let score = 0;
  for (const term of queryTerms) {
    const tf = termFreq.get(term) || 0;
    if (tf === 0) continue;

    // BM25 formula (simplified, without IDF since we don't have corpus stats)
    const numerator = tf * (k1 + 1);
    const denominator = tf + k1 * (1 - b + b * (docLength / avgDocLength));
    score += numerator / denominator;
  }

  return score;
}

// Hybrid search: combine vector similarity and keyword BM25 scores
function hybridScore(vectorScore, keywordScore, alpha = 0.7) {
  // alpha = weight for vector score (0.7 = 70% vector, 30% keyword)
  // This ensures formulas/exact matches get boosted
  return alpha * vectorScore + (1 - alpha) * keywordScore;
}

function getRollingText() {
  // Calculate cutoff based on session elapsed time (relative timestamps)
  const sessionElapsed = state.sessionStartTime ? now() - state.sessionStartTime : 0;
  const cutoff = Math.max(0, sessionElapsed - state.summaryWindowMs);

  // Filter segments within the rolling window using relative timestamps
  const recent = state.segments.filter((s) => !s.__context && (s.endMs ?? 0) >= cutoff);
  const fallback = state.segments.filter((s) => !s.__context).slice(-6); // fallback to last ~6
  const chosen = recent.length ? recent : fallback;
  return chosen.map((s) => s.text).join(' ').trim();
}

/* -------------------- FULL TRANSCRIPT SUMMARY (for session end) -------------------- */
/**
 * Splits text into chunks at sentence boundaries
 */
function chunkTranscript(text, maxChars) {
  const chunks = [];
  const sentences = text.split(/(?<=[.!?])\s+/);
  let currentChunk = '';

  for (const sentence of sentences) {
    if ((currentChunk + ' ' + sentence).length > maxChars && currentChunk.length > 0) {
      chunks.push(currentChunk.trim());
      currentChunk = sentence;
    } else {
      currentChunk = currentChunk ? currentChunk + ' ' + sentence : sentence;
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}

/**
 * Generates a comprehensive summary of the entire transcript.
 * Uses map-reduce chunking for long transcripts to handle token limits.
 */
async function generateComprehensiveSummary(fullTranscript, promptContext = {}) {
  if (!fullTranscript || fullTranscript.length < 100) {
    return 'Transcript too short to summarize.';
  }

  // Token limit estimation: ~4 chars per token, leave room for output
  // Conservative limits to work with most LLM providers
  const MAX_CHARS_PER_CHUNK = 24000; // ~6000 tokens per chunk

  // Build context note from guidelines
  const contextNote = buildPromptContext();
  const guidelinesNote = contextNote.globalGuidelines || contextNote.classGuidelines
    ? `\n\nGuidelines: ${contextNote.globalGuidelines} ${contextNote.classGuidelines}`.trim()
    : '';

  // If transcript fits in one chunk, summarize directly
  if (fullTranscript.length <= MAX_CHARS_PER_CHUNK) {
    const prompt = `Create a comprehensive summary of this complete lecture transcript.${guidelinesNote}

Include:
- Main topics covered in order
- Key concepts and definitions introduced
- Important formulas, equations, or examples (if any)
- Action items, assignments, or next steps mentioned
- Connections to previous material (if referenced)

Write a clear, well-structured summary that captures the full scope of the lecture.

Transcript:
${fullTranscript}`;

    return await llmCall('summarize', prompt, promptContext);
  }

  // For longer transcripts, use map-reduce approach
  const chunks = chunkTranscript(fullTranscript, MAX_CHARS_PER_CHUNK);
  post('ai:log', { message: `Generating comprehensive summary: ${chunks.length} chunks from ${fullTranscript.length} chars` });

  // Phase 1: Summarize each chunk
  const chunkSummaries = [];
  for (let i = 0; i < chunks.length; i++) {
    const chunkPrompt = `Summarize this section (part ${i + 1} of ${chunks.length}) of a lecture.${guidelinesNote}

Focus on:
- Main points covered in this section
- Key terms or concepts introduced
- Any examples or demonstrations
- Keep it concise but capture all important information

Lecture section:
${chunks[i]}`;

    try {
      const summary = await llmCall('summarize', chunkPrompt, promptContext);
      chunkSummaries.push(`[Part ${i + 1}] ${summary}`);
      post('ai:log', { message: `Summarized chunk ${i + 1}/${chunks.length}` });
    } catch (e) {
      post('ai:log', { message: `Failed to summarize chunk ${i + 1}: ${e.message}` });
      // Continue with other chunks even if one fails
    }
  }

  if (chunkSummaries.length === 0) {
    throw new Error('Failed to summarize any chunks of the transcript');
  }

  // Phase 2: Combine summaries into final comprehensive summary
  const combinedText = chunkSummaries.join('\n\n');

  const finalPrompt = `These are summaries of different parts of a lecture, in chronological order.${guidelinesNote}

Combine them into ONE coherent, comprehensive summary that:
- Flows logically from beginning to end
- Highlights the main themes and learning objectives
- Lists key terms, definitions, and concepts
- Includes any action items, assignments, or next steps
- Removes redundancy while keeping all important information

Write a well-structured summary that gives a complete picture of the entire lecture.

Section summaries:
${combinedText}`;

  return await llmCall('summarize', finalPrompt, promptContext);
}

function buildPromptContext() {
  const ctx = state.modelContext || {};
  const classGuidelinesRaw = state.currentClassId ? ctx.classContexts?.[state.currentClassId] : undefined;
  return {
    globalGuidelines: typeof ctx.globalGuidelines === 'string' ? ctx.globalGuidelines.trim() : '',
    classGuidelines: typeof classGuidelinesRaw === 'string' ? classGuidelinesRaw.trim() : '',
    includeActionItems: ctx.includeActionItems !== false,
    emphasiseKeyTerms: ctx.emphasiseKeyTerms !== false,
  };
}

function resetSessionBuffers() {
  state.segments = [];
  state.vectors = [];
  state.normCache = [];
  state.contextSegments = [];
  state.lastSummaryAt = 0;
  state.firstSummaryOfSession = true;
  state.sessionStartTime = null;
}

function buildContextPrimer(maxChars = 500) {
  // Reduced from 1200 to 500 to prevent document context from dominating insights
  // Documents should enhance lecture content, not overwhelm it
  if (!state.contextSegments.length) return '';
  const combined = state.contextSegments.map((seg) => seg.text).join('\n\n');
  return combined.slice(0, maxChars);
}

function getRelevantDocumentContext(lectureText, maxChars = 500) {
  // Use BM25 keyword matching to find document segments relevant to the current lecture content
  // Only includes document context when it's actually related to what's being discussed
  if (!state.contextSegments.length) return { context: '', segmentCount: 0 };
  if (!lectureText || lectureText.length < 50) return { context: '', segmentCount: 0 };

  // Tokenize lecture text to get query terms
  const queryTerms = tokenize(lectureText);
  if (queryTerms.length === 0) return { context: '', segmentCount: 0 };

  // Calculate average document length for BM25
  const avgDocLength = state.contextSegments.length > 0
    ? state.contextSegments.reduce((sum, seg) => sum + tokenize(seg.text || '').length, 0) / state.contextSegments.length
    : 50;

  // Score each document segment using BM25
  const scoredSegments = state.contextSegments.map(seg => ({
    segment: seg,
    score: bm25Score(queryTerms, seg.text, avgDocLength)
  }));

  // Filter for relevance (threshold: 0.5) and sort by score
  const relevantThreshold = 0.5;
  const relevantSegments = scoredSegments
    .filter(item => item.score > relevantThreshold)
    .sort((a, b) => b.score - a.score);

  if (relevantSegments.length === 0) return { context: '', segmentCount: 0 };

  // Concatenate top relevant segments up to maxChars
  let combined = '';
  let segmentCount = 0;
  for (const item of relevantSegments) {
    const segText = item.segment.text + '\n\n';
    if (combined.length + segText.length > maxChars) break;
    combined += segText;
    segmentCount++;
  }

  return {
    context: combined.trim(),
    segmentCount,
    topScore: relevantSegments[0]?.score || 0
  };
}

function randomRequestId(prefix) {
  return `${prefix}_${Math.random().toString(36).slice(2)}`;
}

function requestClassContextPrimer(classId, limit = 5) {
  if (!classId) return Promise.resolve([]);
  return new Promise((resolve, reject) => {
    const requestId = randomRequestId('primer');
    const timeout = setTimeout(() => {
      pendingPrimerRequests.delete(requestId);
      reject(new Error('Primer request timed out'));
    }, 5000);

    pendingPrimerRequests.set(requestId, { resolve, reject, timeout });
    post('class-context:primer:request', { requestId, classId, limit });
  });
}

function requestClassContextSearch(classId, queryEmbedding, limit = 10, excludeIds = []) {
  if (!classId) return Promise.resolve([]);
  return new Promise((resolve, reject) => {
    const requestId = randomRequestId('kb');
    const timeout = setTimeout(() => {
      pendingClassSearchRequests.delete(requestId);
      reject(new Error('Class context search timed out'));
    }, 5000);

    pendingClassSearchRequests.set(requestId, { resolve, reject, timeout });
    post('class-context:search:request', {
      requestId,
      classId,
      queryEmbedding: Array.from(queryEmbedding),
      limit,
      excludeIds,
    });
  });
}

async function loadClassContextPrimer(classId) {
  if (!classId) return;
  try {
    const primerSegments = await requestClassContextPrimer(classId, 5);
    primerSegments
      .filter((seg) => seg?.text)
      .forEach((seg) => {
        const text = typeof seg.text === 'string' ? seg.text.trim() : '';
        if (!text) return;
        const id = seg.id || randomRequestId('ctx');
        if (state.contextSegments.some((existing) => existing.id === id)) return;
        const contextSeg = {
          id,
          text,
          __context: true,
          sourceId: seg.sourceId || null,
          classId: seg.classId || classId,
          startMs: -1,
          endMs: -1,
        };
        state.contextSegments.push(contextSeg);
      });
  } catch (error) {
    console.warn('[ClassContext] Failed to load primer:', error.message);
  }
}

/* -------------------- EMBEDDING -------------------- */
async function indexSegment(seg) {
  if (!state.provider?.embed) return null;
  if (now() < state.embedDisabledUntil) return null;

  try {
    const [vec] = await state.provider.embed([seg.text]);
    if (vec) {
      state.vectors.push(vec);
      state.normCache.push(norm(vec));
      return vec; // Return embedding for disk storage
    } else {
      state.vectors.push(null);
      state.normCache.push(0);
      return null;
    }
  } catch (e) {
    const msg = String(e?.message ?? e);
    post('ai:log', { message: 'Embedding failed: ' + msg });
    // Pause embeddings for 10 min on quota/rate issues
    if (/429|quota|rate/i.test(msg)) {
      state.embedDisabledUntil = now() + 10 * 60 * 1000;
      post('ai:log', { message: 'Embeddings paused for 10 minutes.' });
    }
    state.vectors.push(null);
    state.normCache.push(0);
    return null;
  }
}

/* -------------------- LLM CALL WITH FALLBACK -------------------- */
async function llmCall(fnName, ...args) {
  const t = Date.now();
  const canUsePrimary = t >= state.llmDisabledUntil;

  async function call(p) {
    if (!p || typeof p[fnName] !== 'function') throw new Error(`LLM method ${fnName} not available`);
    return p[fnName](...args);
  }

  // 1) Try primary if not on cooldown
  if (canUsePrimary) {
    try {
      return await call(state.llmPrimary);
    } catch (e) {
      const msg = String(e?.message ?? e);
      // If rate/quota/server error — enter cooldown and try backup
      if (/429|quota|rate|5\d\d|unavailable/i.test(msg)) {
        state.llmDisabledUntil = t + 5 * 60 * 1000; // 5 min
        if (t - state.llmLastThrottleLogAt > 10_000) { // log at most every 10s
          state.llmLastThrottleLogAt = t;
          post('ai:log', { message: `LLM primary throttled (${msg.slice(0, 140)}). Using backup for 5 min.` });
        }
        if (state.llmBackup) {
          return await call(state.llmBackup);
        }
      }
      // non-throttle error: rethrow
      throw e;
    }
  }

  // 2) Primary on cooldown → use backup only
  if (state.llmBackup) {
    return await call(state.llmBackup);
  }

  // 3) No backup configured → last resort: try primary anyway
  return await call(state.llmPrimary);
}

/* -------------------- LLM STREAMING CALL -------------------- */
async function* llmStreamCall(fnName, ...args) {
  const t = Date.now();
  const canUsePrimary = t >= state.llmDisabledUntil;

  async function* callStream(p) {
    if (!p || typeof p[fnName] !== 'function') {
      throw new Error(`LLM streaming method ${fnName} not available`);
    }
    const gen = p[fnName](...args);
    for await (const chunk of gen) {
      yield chunk;
    }
  }

  // Try primary if not on cooldown
  if (canUsePrimary && state.llmPrimary?.[fnName]) {
    try {
      for await (const chunk of callStream(state.llmPrimary)) {
        yield chunk;
      }
      return;
    } catch (e) {
      const msg = String(e?.message ?? e);
      if (/429|quota|rate|5\d\d|unavailable/i.test(msg) && state.llmBackup?.[fnName]) {
        state.llmDisabledUntil = t + 5 * 60 * 1000;
        for await (const chunk of callStream(state.llmBackup)) {
          yield chunk;
        }
        return;
      }
      throw e;
    }
  }

  // Fallback to backup or primary
  const provider = state.llmBackup?.[fnName] ? state.llmBackup : state.llmPrimary;
  if (provider?.[fnName]) {
    for await (const chunk of callStream(provider)) {
      yield chunk;
    }
  }
}

/* -------------------- SUMMARIZATION LOOP -------------------- */
async function maybeSummarize() {
  const t = Date.now();
  if (t - state.lastSummaryAt < state.minSummarizeEveryMs) return;

  const lectureText = getRollingText();

  // Require minimum live transcript (300 chars = ~1-2 minutes of speech)
  // This ensures insights are lecture-focused, with documents enhancing rather than dominating
  if (lectureText.length < 300) return;

  // Smart document context inclusion:
  // - First summary: Full document introduction (1200 chars)
  // - Subsequent summaries: Only relevant document segments (BM25 matching, max 500 chars)
  let documentContext = '';
  let documentContextUsed = false;
  let documentSegmentCount = 0;
  let isFirstSummary = state.firstSummaryOfSession;

  if (state.firstSummaryOfSession) {
    // First summary: introduce document comprehensively
    documentContext = buildContextPrimer(1200);
    if (documentContext) {
      documentContextUsed = true;
      documentSegmentCount = state.contextSegments.length;
      post('ai:log', {
        message: `First summary: including full document context (${documentContext.length} chars, ${documentSegmentCount} segments)`
      });
    }
    state.firstSummaryOfSession = false;
  } else {
    // Subsequent summaries: only include document when relevant to lecture
    const relevanceResult = getRelevantDocumentContext(lectureText, 500);
    documentContext = relevanceResult.context;
    documentSegmentCount = relevanceResult.segmentCount;
    documentContextUsed = documentContext.length > 0;

    if (documentContextUsed) {
      post('ai:log', {
        message: `Document context relevant (BM25: ${relevanceResult.topScore.toFixed(2)}): including ${documentSegmentCount} segments (${documentContext.length} chars)`
      });
    }
  }

  const text = documentContext ? `${documentContext}\n\n${lectureText}`.trim() : lectureText;
  if (!text) return;

  // throttle window starts even if downstream fails
  state.lastSummaryAt = t;

  try {
    const promptContext = buildPromptContext();
    const includeActions = promptContext.includeActionItems !== false;
    const emphasiseTerms = promptContext.emphasiseKeyTerms !== false;

    const [summary, actions, keywords] = await Promise.all([
      llmCall('summarize', text, promptContext),
      includeActions ? llmCall('extractActions', text, promptContext) : Promise.resolve([]),
      emphasiseTerms ? llmCall('keywords', text, promptContext) : Promise.resolve([]),
    ]);
    post('ai:update', {
      summary,
      actions,
      keywords,
      promptContext,
      ts: t,
      // Metadata for UI to highlight document-enhanced insights
      documentContextUsed,
      documentSegmentCount,
      isFirstSummary,
    });
  } catch (e) {
    post('ai:error', { where: 'maybeSummarize', message: String(e?.message ?? e) });
  }
}


/* -------------------- CROSS-ENCODER RE-RANKING -------------------- */
async function loadReranker() {
  // Lazy load re-ranker model only when needed
  if (state.reranker) return state.reranker;
  if (state.rerankerLoading) return state.rerankerLoading;

  state.rerankerLoading = (async () => {
    try {
      const { pipeline } = await import('@xenova/transformers');
      const reranker = await pipeline('text-classification', 'Xenova/ms-marco-MiniLM-L-6-v2');
      state.reranker = reranker;
      post('ai:log', { message: 'Cross-encoder re-ranker loaded: ms-marco-MiniLM-L-6-v2' });
      return reranker;
    } catch (e) {
      post('ai:log', { message: `Re-ranker loading failed: ${e.message}` });
      state.reranker = null;
      return null;
    } finally {
      state.rerankerLoading = null;
    }
  })();

  return state.rerankerLoading;
}

async function rerankResults(query, hits, topN = 20) {
  // Re-rank top N results using cross-encoder for better precision
  if (!hits || hits.length === 0) return hits;

  const reranker = await loadReranker();
  if (!reranker) return hits; // Fallback to original ranking

  const topHits = hits.slice(0, topN);
  const rerankedScores = [];

  try {
    // Score each segment with cross-encoder
    for (const [_score, item, source] of topHits) {
      try {
        const seg = source === 'memory' || source === 'recent' ? state.segments[item] : item;

        // Robust text extraction - handle various segment structures
        let textContent = null;
        if (seg && typeof seg === 'object') {
          textContent = typeof seg.text === 'string' ? seg.text : null;
        }

        if (!textContent || textContent.trim().length === 0) {
          rerankedScores.push([_score * 0.5, item, source]); // Keep original score but penalize
          continue;
        }

        // Ensure query is also a valid string
        if (typeof query !== 'string' || query.trim().length === 0) {
          rerankedScores.push([_score, item, source]);
          continue;
        }

        // Cross-encoder input: object with text (query) and text_pair (passage)
        const result = await reranker({ text: query, text_pair: textContent }, { topk: 1 });
        const crossScore = result?.[0]?.score ?? 0;
        rerankedScores.push([crossScore, item, source]);
      } catch (segError) {
        // If individual segment scoring fails, keep original score
        rerankedScores.push([_score, item, source]);
      }
    }

    // Sort by cross-encoder scores
    rerankedScores.sort((a, b) => b[0] - a[0]);

    post('ai:log', {
      message: `Re-ranked ${topHits.length} results (top score: ${rerankedScores[0]?.[0]?.toFixed(3) ?? 'N/A'})`
    });

    // Keep remaining hits (not re-ranked) at the end
    return [...rerankedScores, ...hits.slice(topN)];
  } catch (e) {
    post('ai:log', { message: `Re-ranking failed: ${e.message}` });
    return hits; // Fallback to original ranking
  }
}

/* -------------------- QUERY EXPANSION -------------------- */
async function expandQuery(query) {
  // Skip expansion for very short queries or if LLM unavailable
  if (query.length < 10 || !state.llmPrimary) return [query];

  try {
    const expansionPrompt = `Generate 2-3 synonymous search queries for: "${query}"
Focus on alternative phrasings, abbreviations, and related terms.
Respond with only a JSON array of strings, no explanation.
Example: ["original query", "synonym 1", "synonym 2"]`;

    const response = await llmCall('summarize', expansionPrompt, buildPromptContext());
    const cleaned = response.replace(/```(?:json)?\s*([\s\S]*?)```/gi, (_, body) => body || '').trim();
    const expanded = JSON.parse(cleaned);

    if (Array.isArray(expanded) && expanded.length > 0) {
      // Deduplicate and limit to 4 total queries
      const unique = [...new Set([query, ...expanded])];
      post('ai:log', { message: `Query expanded: ${query} → ${unique.length} variants` });
      return unique.slice(0, 4);
    }
  } catch (e) {
    post('ai:log', { message: `Query expansion failed: ${e.message}` });
  }

  return [query]; // Fallback to original
}

/* -------------------- CONTEXTUAL CHUNK EXPANSION -------------------- */
function expandSegmentsWithContext(segments, allSegments) {
  // For each retrieved segment, include adjacent segments for better coherence
  const expandedIds = new Set();
  const expanded = [];

  for (const seg of segments) {
    if (!seg.id) continue;

    // Find this segment in the full list
    const idx = allSegments.findIndex(s => s.id === seg.id);
    if (idx === -1) {
      expanded.push(seg);
      continue;
    }

    // Add previous segment (if not already included)
    if (idx > 0 && !expandedIds.has(allSegments[idx - 1].id)) {
      const prev = allSegments[idx - 1];
      if (!prev.__context) { // Don't expand context segments
        expanded.push({ ...prev, __expanded: true, __adjacentTo: seg.id });
        expandedIds.add(prev.id);
      }
    }

    // Add the segment itself
    if (!expandedIds.has(seg.id)) {
      expanded.push(seg);
      expandedIds.add(seg.id);
    }

    // Add next segment (if not already included)
    if (idx < allSegments.length - 1 && !expandedIds.has(allSegments[idx + 1].id)) {
      const next = allSegments[idx + 1];
      if (!next.__context) { // Don't expand context segments
        expanded.push({ ...next, __expanded: true, __adjacentTo: seg.id });
        expandedIds.add(next.id);
      }
    }
  }

  return expanded;
}

/* -------------------- FAST QUERY (with disk fallback) -------------------- */
async function answerQueryFast(query, opts = {}) {
  // Increased from 6 to 20 for better context retrieval (especially for formulas/equations)
  const k = opts.k || 20;
  const searchFullHistory =
    typeof opts.searchFullHistory === 'boolean' ? opts.searchFullHistory : true;

  // Phase 3: Query Expansion - generate synonymous queries
  const queries = opts.expandQuery !== false ? await expandQuery(query) : [query];
  const primaryQuery = queries[0];

  // Try semantic retrieval if we have embed; else keyword fallback
  let qv = null, nq = 0;
  try {
    if (state.provider?.embed) {
      [qv] = await state.provider.embed([primaryQuery]);
      nq = norm(qv);
    }
  } catch { /* ignore, fallback below */ }

  let hits = [];

  // 1. HYBRID SEARCH: Combine vector similarity + BM25 keyword scoring
  // Phase 2: This dramatically improves formula/equation/name retrieval

  // Calculate average document length for BM25
  const avgDocLength = state.segments.length > 0
    ? state.segments.reduce((sum, seg) => sum + tokenize(seg.text || '').length, 0) / state.segments.length
    : 50; // fallback

  // Tokenize all queries for BM25
  const allQueryTerms = new Set();
  for (const q of queries) {
    tokenize(q).forEach(term => allQueryTerms.add(term));
  }
  const queryTermsArray = Array.from(allQueryTerms);

  if (queryTermsArray.length > 0) {
    post('ai:log', { message: `Hybrid search: ${queryTermsArray.length} query terms, ${state.segments.length} segments` });
  }

  if (qv && nq) {
    // HYBRID: Vector + BM25
    const vectorScoreMap = new Map(); // segment index -> max vector score
    const keywordScoreMap = new Map(); // segment index -> BM25 score

    // 1a. Vector search with primary query
    for (let i = 0; i < state.vectors.length; i++) {
      const v = state.vectors[i]; const nv = state.normCache[i];
      if (!v || !nv) continue;
      const score = cosineSim(qv, v, nv);
      vectorScoreMap.set(i, score);
    }

    // 1b. Vector search with expanded queries (if any)
    if (queries.length > 1) {
      try {
        const expandedEmbeddings = await state.provider.embed(queries.slice(1));
        for (const qvExpanded of expandedEmbeddings) {
          for (let i = 0; i < state.vectors.length; i++) {
            const v = state.vectors[i]; const nv = state.normCache[i];
            if (!v || !nv) continue;
            const score = cosineSim(qvExpanded, v, nv);
            vectorScoreMap.set(i, Math.max(vectorScoreMap.get(i) || 0, score));
          }
        }
      } catch (e) {
        post('ai:log', { message: `Expanded query embedding failed: ${e.message}` });
      }
    }

    // 1c. BM25 keyword search for all segments
    for (let i = 0; i < state.segments.length; i++) {
      const seg = state.segments[i];
      if (!seg?.text) continue;
      const bm25 = bm25Score(queryTermsArray, seg.text, avgDocLength);
      if (bm25 > 0) {
        keywordScoreMap.set(i, bm25);
      }
    }

    // Normalize BM25 scores to [0, 1] range for fair combination
    const maxBM25 = Math.max(...keywordScoreMap.values(), 1);
    for (const [i, score] of keywordScoreMap.entries()) {
      keywordScoreMap.set(i, score / maxBM25);
    }

    // 1d. Combine scores using hybrid fusion (70% vector, 30% keyword)
    const hybridScoreMap = new Map();
    const allIndices = new Set([...vectorScoreMap.keys(), ...keywordScoreMap.keys()]);
    for (const i of allIndices) {
      const vecScore = vectorScoreMap.get(i) || 0;
      const kwScore = keywordScoreMap.get(i) || 0;
      hybridScoreMap.set(i, hybridScore(vecScore, kwScore, 0.7));
    }

    hits = Array.from(hybridScoreMap.entries()).map(([i, score]) => [score, i, 'memory']);
    hits.sort((a, b) => b[0] - a[0]);
  } else {
    // Fallback: Pure BM25 keyword search if embeddings unavailable
    const keywordScoreMap = new Map();
    for (let i = 0; i < state.segments.length; i++) {
      const seg = state.segments[i];
      if (!seg?.text) continue;
      const bm25 = bm25Score(queryTermsArray, seg.text, avgDocLength);
      if (bm25 > 0) {
        keywordScoreMap.set(i, bm25);
      }
    }
    hits = Array.from(keywordScoreMap.entries()).map(([i, score]) => [score, i, 'memory']);
    hits.sort((a, b) => b[0] - a[0]);
  }

  const memoryHits = hits.slice(0, k);

  // 2. If searching full history OR memory results are insufficient, request disk search
  let diskHits = [];
  if (searchFullHistory && state.currentSessionId && qv) {
    // Request disk search from main process
    try {
      const memoryIds = state.segments.map(s => s.id);
      const diskResults = await requestDiskSearch(state.currentSessionId, qv, k, memoryIds);
      diskHits = diskResults.map(r => [r.score, r.segment, 'disk']);
    } catch (e) {
      post('ai:log', { message: `Disk search failed: ${e.message}` });
    }
  }

  let kbHits = [];
  if (qv) {
    const searchTargets = new Set();
    if (state.currentClassId) searchTargets.add(state.currentClassId);
    searchTargets.add(GLOBAL_CONTEXT_CLASS_ID);
    const memoryIds = state.segments.map((s) => s.id);

    for (const classId of searchTargets) {
      try {
        const searchStartTime = Date.now();
        const kbResults = await requestClassContextSearch(classId, qv, Math.max(k, 8), memoryIds);
        const searchDuration = Date.now() - searchStartTime;

        if (kbResults && kbResults.length > 0) {
          post('ai:log', {
            message: `Found ${kbResults.length} class materials (${classId === GLOBAL_CONTEXT_CLASS_ID ? 'global' : classId}) in ${searchDuration}ms. Top score: ${kbResults[0]?.score?.toFixed(3) || 'N/A'}`,
          });

          kbResults.forEach((r) => {
            kbHits.push([
              r.score,
              { ...r.segment, __context: true, classId, __retrievalSource: classId === GLOBAL_CONTEXT_CLASS_ID ? 'global' : 'class' },
              classId === GLOBAL_CONTEXT_CLASS_ID ? 'global' : 'class',
            ]);
          });
        } else {
          post('ai:log', {
            message: `No relevant class materials found for ${classId === GLOBAL_CONTEXT_CLASS_ID ? 'global' : classId} (searched ${searchDuration}ms)`,
          });
        }
      } catch (e) {
        post('ai:log', {
          message: `⚠️ Class context search FAILED (${classId === GLOBAL_CONTEXT_CLASS_ID ? 'global' : classId}): ${e.message}. Documents NOT included in answer.`,
          error: true,
        });
      }
    }

    // Alert if classId is set but no documents were retrieved
    if (searchTargets.size > 0 && kbHits.length === 0 && state.currentClassId) {
      post('ai:log', {
        message: `⚠️ No class materials retrieved despite classId being set. This may indicate: (1) No documents uploaded to class, (2) Search query doesn't match documents, or (3) Documents haven't been embedded yet.`,
        warning: true,
      });
    }
  }

  // 3. Merge and rank results
  const allHits = [...memoryHits, ...diskHits, ...kbHits];
  allHits.sort((a, b) => b[0] - a[0]);

  // Add recency boost: always include last N non-context segments
  const recentSegments = state.segments
    .filter(s => !s.__context)
    .slice(-5)  // Last 5 segments
    .map((seg, idx) => [0.95 - (idx * 0.05), state.segments.indexOf(seg), 'recent']);  // High scores with slight decay

  // Merge recent segments with search results (recent gets priority via higher scores)
  const allHitsWithRecent = [...allHits, ...recentSegments];
  allHitsWithRecent.sort((a, b) => b[0] - a[0]);

  // Phase 4: Cross-encoder re-ranking for improved precision (optional)
  const reranked = opts.useReranker !== false
    ? await rerankResults(query, allHitsWithRecent, Math.min(20, allHitsWithRecent.length))
    : allHitsWithRecent;

  const topHits = reranked.slice(0, Math.max(k, 10));  // At least 10 segments

  // 4. Phase 3: Apply contextual chunk expansion (include adjacent segments)
  const retrievedSegments = topHits
    .map(([_score, item, source]) => {
      const seg = source === 'memory' || source === 'recent' ? state.segments[item] : item;
      return seg && seg.text ? { ...seg, __retrievalSource: source } : null;
    })
    .filter(Boolean);

  // Expand with adjacent context
  const expandedSegments = opts.expandContext !== false
    ? expandSegmentsWithContext(retrievedSegments, state.segments)
    : retrievedSegments;

  // Extract structured segment data for persistence (limit to 20 segments)
  const relevantSegments = expandedSegments
    .filter(seg => seg && seg.id && seg.text)
    .slice(0, 20)  // Limit to prevent database bloat
    .map(seg => ({
      id: seg.id,
      text: seg.text.slice(0, 200),  // Truncate text to 200 chars
      startMs: seg.startMs || null,
      endMs: seg.endMs || null,
      source: seg.__context
        ? (seg.classId === GLOBAL_CONTEXT_CLASS_ID ? 'global' : 'class')
        : 'transcript',
      fileName: seg.metadata?.source || null,
      score: null,
    }));

  // 5. Format context
  const includedIds = new Set();
  const sourceCounts = { memory: 0, disk: 0, class: 0, global: 0, recent: 0, expanded: 0 };
  const ctxLines = expandedSegments
    .map((seg) => {
      if (!seg || !seg.text) return null;
      includedIds.add(seg.id);

      const source = seg.__retrievalSource || 'expanded';

      // Track source for logging
      if (seg.__expanded) sourceCounts.expanded++;
      else if (source === 'recent') sourceCounts.recent++;
      else if (source === 'memory') sourceCounts.memory++;
      else if (source === 'disk') sourceCounts.disk++;
      else if (source === 'class') sourceCounts.class++;
      else if (source === 'global') sourceCounts.global++;

      const sourceLabel =
        seg.__context
          ? seg.classId === GLOBAL_CONTEXT_CLASS_ID
            ? `[📚 Global Reference]`
            : `[📄 Class Material${seg.metadata?.source ? ': ' + seg.metadata.source : ''}]`
          : seg.__expanded
            ? `[Adjacent] [${fmtTs(seg.startMs)}-${fmtTs(seg.endMs)}]`
            : source === 'recent'
              ? `[Recent] [${fmtTs(seg.startMs)}-${fmtTs(seg.endMs)}]`
              : `[${fmtTs(seg.startMs)}-${fmtTs(seg.endMs)}]`;
      // For class materials, filename is already in sourceLabel, so don't duplicate
      const origin = (seg.__context && seg.metadata?.source) ? '' : (seg.metadata?.source ? ` (${seg.metadata.source})` : '');
      return `• ${sourceLabel} ${seg.text}${origin}`;
    })
    .filter(Boolean);

  // Log retrieval breakdown for debugging
  post('ai:log', {
    message: `Q&A retrieval: ${sourceCounts.recent} recent, ${sourceCounts.memory} memory, ${sourceCounts.disk} disk, ${sourceCounts.class} class, ${sourceCounts.global} global, ${sourceCounts.expanded} adjacent`
  });

  const extraContextSnippets = [];
  const queryLower = query.toLowerCase();
  for (const seg of state.contextSegments) {
    if (!seg?.text) continue;
    if (includedIds.has(seg.id)) continue;
    const sourceLabel = seg.classId === GLOBAL_CONTEXT_CLASS_ID
      ? `[📚 Global Reference]`
      : `[📄 Class Material${seg.metadata?.source ? ': ' + seg.metadata.source : ''}]`;
    if (qv && nq) {
      extraContextSnippets.push(`• ${sourceLabel} ${seg.text}`);
      includedIds.add(seg.id);
    } else if (queryLower && seg.text.toLowerCase().includes(queryLower)) {
      extraContextSnippets.push(`• ${sourceLabel} ${seg.text}`);
      includedIds.add(seg.id);
    }
    if (extraContextSnippets.length >= Math.max(3, Math.ceil(k / 2))) break;
  }

  if (!extraContextSnippets.length && state.contextSegments.length) {
    const primer = state.contextSegments.slice(0, Math.min(3, state.contextSegments.length));
    primer.forEach((seg) => {
      if (!seg?.text) return;
      if (includedIds.has(seg.id)) return;
      const sourceLabel = seg.classId === GLOBAL_CONTEXT_CLASS_ID
        ? `[📚 Global Reference]`
        : `[📄 Class Material${seg.metadata?.source ? ': ' + seg.metadata.source : ''}]`;
      extraContextSnippets.push(`• ${sourceLabel} ${seg.text}`);
      includedIds.add(seg.id);
    });
  }

  const combinedSnippets = [...ctxLines, ...extraContextSnippets].filter(Boolean).join('\n');

  const cached = {
    rollingSummary: getRollingText().slice(-800),
    searchedFullHistory: searchFullHistory,
    memoryHits: memoryHits.length,
    diskHits: diskHits.length,
    classHits: kbHits.length,
  };

  // Log source breakdown for answer attribution
  const sourceBreakdown = {
    transcript: sourceCounts.memory + sourceCounts.recent + sourceCounts.expanded + sourceCounts.disk,
    classMaterials: sourceCounts.class,
    globalMaterials: sourceCounts.global,
  };
  post('ai:log', {
    message: `Answer sources: ${sourceBreakdown.transcript} transcript segments, ${sourceBreakdown.classMaterials} class materials, ${sourceBreakdown.global} global references`,
    sourceBreakdown,
  });

  if (opts.mode === 'snippets') return { mode: 'snippets', snippets: combinedSnippets, cached };

  try {
    // When useExtra is enabled, allow AI to use its general knowledge + snippets
    // When disabled, restrict to transcript/snippets only
    const useExtra = opts.useExtra === true;

    // Unified comprehensive prompt for both modes (matches streaming mode)
    const prompt = `You are an educational assistant helping students understand lecture material. ${
      useExtra
        ? 'You have access to class snippets AND your general knowledge to provide comprehensive answers.'
        : 'Answer based strictly on the class snippets provided.'
    }

Query: ${query}

Class Snippets (from the lecture):
${combinedSnippets || '(No snippets available)'}

Instructions:
- Provide a comprehensive, educational answer that helps the student deeply understand the topic
- **Emphasize key terms**, formulas, and definitions using bold markdown
- Structure your answer with clear explanations:
  1. Start with the core concept or direct answer to the question
  2. Provide detailed explanation with context
  3. Include relevant examples or applications
  4. If applicable, explain the reasoning or derivation
${useExtra
  ? '- Use the class snippets to ground your answer in what was discussed in the lecture\n- Enhance with your general knowledge to provide additional context, explanations, or clarifications\n- Clearly distinguish lecture content from supplementary knowledge when relevant (e.g., "From the lecture..." vs "Additionally...")'
  : '- Use only information from the provided snippets\n- If the snippets don\'t contain enough information, explain what\'s available and what\'s missing\n- Do not add external knowledge beyond what\'s in the snippets'
}
- For mathematical content, present formulas clearly and explain the variables
- Be thorough and educational - prioritize helping the student learn over brevity

Your goal is to provide the kind of comprehensive answer a tutor would give, not a quick lookup.`;

    const answer = await llmCall('answerQuery', prompt, buildPromptContext()); // uses comprehensive prompt directly
    return { mode: 'qa', answer, snippets: combinedSnippets, relevantSegments, cached, useExtra };
  } catch (e) {
    return { mode: 'snippets', snippets: combinedSnippets, relevantSegments: [], cached, error: String(e?.message ?? e) };
  }
}

// Helper to request disk search from main process
function requestDiskSearch(sessionId, queryEmbedding, limit, excludeIds) {
  return new Promise((resolve, reject) => {
    const requestId = 'disk_' + Math.random().toString(36).slice(2);
    const timeout = setTimeout(() => reject(new Error('Disk search timeout')), 5000);

    const handler = (msg) => {
      if (msg?.type === 'disk-search:result' && msg?.payload?.requestId === requestId) {
        clearTimeout(timeout);
        parentPort.off('message', handler);
        resolve(msg.payload.results || []);
      }
    };

    parentPort.on('message', handler);
    post('disk-search:request', {
      requestId,
      sessionId,
      queryEmbedding: Array.from(queryEmbedding),
      limit,
      excludeIds
    });
  });
}

/* -------------------- MESSAGE HANDLER -------------------- */
parentPort.on('message', async (msg) => {
  try {
    if (msg?.type === 'provider:set') {
      const cfg = msg.payload || {};
      const mode = cfg.provider || process.env.AI_PROVIDER || 'hybrid-gemini';

      // Build clean configs for each LLM
      const geminiCfg = {
        provider: 'gemini',
        apiKey: cfg.geminiApiKey,
        model: cfg.geminiModel || 'gemini-2.5-flash'
      };

      const openaiCfg = {
        provider: 'openai',
        apiKey: cfg.openaiApiKey,          // <-- from index.js setProviderConfig
        baseUrl: cfg.openaiBaseUrl,         // optional (defaults to https://api.openai.com/v1)
        model: cfg.openaiModel            // optional (defaults in providerFactory)
      };

      const openrouterCfg = {
        provider: 'openrouter',
        apiKey: cfg.openrouterApiKey,      // <-- NOTE all-lowercase 'openrouterApiKey'
        baseUrl: cfg.baseUrl,               // e.g. https://openrouter.ai/api/v1
        model: cfg.model,                 // e.g. meta/llama-3.1-8b-instruct
        referer: cfg.referer,
        title: cfg.title
      };

      if (mode === 'hybrid-gemini') {
        state.llmPrimary = createProvider(geminiCfg);
        state.llmBackup = createProvider(openaiCfg);
        state.provider = createProvider({ provider: 'local-emb' }); // Xenova embeddings
      } else if (mode === 'hybrid-openai') {
        state.llmPrimary = createProvider(openaiCfg);
        state.llmBackup = createProvider(openrouterCfg);
        state.provider = createProvider({ provider: 'local-emb' }); // Xenova embeddings
      } else if (mode === 'hybrid-openrouter') {
        state.llmPrimary = createProvider(openrouterCfg);
        state.llmBackup = createProvider(openaiCfg);
        state.provider = createProvider({ provider: 'local-emb' });
      } else if (mode === 'gemini') {
        // Pure Gemini mode
        const p = createProvider({ provider: 'gemini', apiKey: geminiCfg.apiKey, model: geminiCfg.model });
        state.llmPrimary = p; state.llmBackup = null; state.provider = p;
      } else {
        // single provider (not recommended, but safe fallback)
        const p = createProvider({ provider: mode, apiKey: openaiCfg.apiKey || openrouterCfg.apiKey });
        state.llmPrimary = p; state.llmBackup = null; state.provider = p;
      }

      // Determine primary provider name for logging
      let primaryName = 'unknown';
      let backupName = 'none';

      if (mode === 'hybrid-gemini') {
        primaryName = 'gemini';
        backupName = 'openai';
      } else if (mode === 'hybrid-openai') {
        primaryName = 'openai';
        backupName = 'openrouter';
      } else if (mode === 'hybrid-openrouter') {
        primaryName = 'openrouter';
        backupName = 'openai';
      } else if (mode === 'gemini') {
        primaryName = 'gemini';
      } else if (mode.includes('openai')) {
        primaryName = 'openai';
      } else if (mode.includes('openrouter')) {
        primaryName = 'openrouter';
      }

      post('ai:log', {
        message: `LLM primary=${primaryName}; backup=${backupName}; embeddings=Xenova`
      });
      post('ai:log', { message: `cfg keys -> gemini:${!!cfg.geminiApiKey} openai:${!!cfg.openaiApiKey} openrouter:${!!cfg.openrouterApiKey}` });

      return;
    }

    if (msg?.type === 'debug:forceBackup') { state.llmDisabledUntil = Date.now() + 5 * 60 * 1000; post('ai:log', { message: 'Primary LLM forced into cooldown' }); return; }

    if (msg?.type === 'context:add') {
      const { requestId, classId, sourceId, segments } = msg.payload || {};
      try {
        if (!segments || !segments.length) {
          throw new Error('No segments provided for context ingestion');
        }
        const texts = segments.map((seg) => seg.text || '');
        let vectors = [];
        if (state.provider?.embed) {
          try {
            vectors = await state.provider.embed(texts);
          } catch (embedError) {
            console.warn('[ClassContext] Embedding provider failed, storing without embeddings:', embedError);
            vectors = [];
          }
        }
        const prepared = segments.map((seg, idx) => {
          const vector = vectors?.[idx];
          return {
            id: seg.id,
            orderIndex: seg.orderIndex ?? idx,
            text: seg.text,
            metadata: seg.metadata || null,
            embedding: vector ? Array.from(vector) : null,
          };
        });
        post('context:save', { requestId, classId, sourceId, segments: prepared });
      } catch (error) {
        post('context:save', {
          requestId,
          classId,
          sourceId,
          error: String(error?.message ?? error),
        });
      }
      return;
    }


    if (msg?.type === 'model-context:set') {
      const incoming = msg.payload || {};
      state.modelContext = {
        globalGuidelines:
          typeof incoming.globalGuidelines === 'string'
            ? incoming.globalGuidelines
            : state.modelContext.globalGuidelines,
        includeActionItems:
          typeof incoming.includeActionItems === 'boolean'
            ? incoming.includeActionItems
            : state.modelContext.includeActionItems,
        emphasiseKeyTerms:
          typeof incoming.emphasiseKeyTerms === 'boolean'
            ? incoming.emphasiseKeyTerms
            : state.modelContext.emphasiseKeyTerms,
        classContexts:
          incoming.classContexts && typeof incoming.classContexts === 'object'
            ? incoming.classContexts
            : state.modelContext.classContexts,
      };
      post('ai:log', { message: 'Model context updated' });
      return;
    }

    if (msg?.type === 'class-context:primer:result') {
      const { requestId, segments } = msg.payload || {};
      const pending = pendingPrimerRequests.get(requestId);
      if (pending) {
        pendingPrimerRequests.delete(requestId);
        clearTimeout(pending.timeout);
        pending.resolve(segments || []);
      }
      return;
    }

    if (msg?.type === 'class-context:search:result') {
      const { requestId, results } = msg.payload || {};
      const pending = pendingClassSearchRequests.get(requestId);
      if (pending) {
        pendingClassSearchRequests.delete(requestId);
        clearTimeout(pending.timeout);
        pending.resolve(results || []);
      }
      return;
    }

    if (msg?.type === 'session:start') {
      resetSessionBuffers();
      state.currentSessionId = msg.payload.sessionId;
      state.currentClassId = msg.payload.classId || null;
      state.sessionStartTime = now(); // Track session start for relative timestamp calculation
      await loadClassContextPrimer(GLOBAL_CONTEXT_CLASS_ID);
      if (state.currentClassId) {
        await loadClassContextPrimer(state.currentClassId);
      }

      // Log classId status for debugging document context integration
      if (state.currentClassId) {
        post('ai:log', {
          message: `Session started with classId: ${state.currentClassId}. Class materials will be searched. Total contextChunks=${state.contextSegments.length}`,
        });
      } else {
        post('ai:log', {
          message: `Session started without classId. Only transcript will be used for Q&A. Total contextChunks=${state.contextSegments.length}`,
        });
      }
      return;
    }

    if (msg?.type === 'session:end') {
      post('ai:log', { message: `Session ended: ${state.currentSessionId}` });
      resetSessionBuffers();
      state.currentSessionId = null;
      state.currentClassId = null;
      return;
    }

    // Generate comprehensive summary for the full transcript (triggered on session stop)
    if (msg?.type === 'session:generate-final-summary') {
      const { requestId, fullTranscript, promptContext } = msg.payload || {};
      post('ai:log', { message: `Generating final summary for ${fullTranscript?.length || 0} chars` });
      try {
        const summary = await generateComprehensiveSummary(fullTranscript, promptContext || {});
        post('session:final-summary:result', { requestId, success: true, summary });
      } catch (error) {
        post('session:final-summary:result', {
          requestId,
          success: false,
          error: String(error?.message ?? error),
        });
      }
      return;
    }

    if (msg?.type === 'segment') {
      const seg = msg.payload;
      if (seg?.text) {
        // Normalize timestamps - Deepgram provides relative timestamps (ms from audio start)
        // We preserve these relative timestamps for accurate timing within the session
        // Only fallback to session-relative time if timestamps are completely missing
        const sessionElapsed = state.currentSessionId ? now() - (state.sessionStartTime || now()) : 0;

        if (typeof seg.endMs !== 'number' || seg.endMs < 0) {
          seg.endMs = sessionElapsed;
        }
        if (typeof seg.startMs !== 'number' || seg.startMs < 0) {
          seg.startMs = Math.max(0, seg.endMs - 2000);
        }

        // Store segment in memory
        state.segments.push(seg);
        const contextCount = state.contextSegments.length;
        // Raised from 2000 to 50000 to support long lectures (2+ hours)
        // Memory impact: ~50MB for 50k segments (negligible)
        const maxLectureSegments = 50000;
        const lectureCount = state.segments.length - contextCount;
        if (lectureCount > maxLectureSegments) {
          const drop = lectureCount - maxLectureSegments;
          state.segments.splice(contextCount, drop);
          state.vectors.splice(contextCount, drop);
          state.normCache.splice(contextCount, drop);
        }

        // Background: embed & maybe summarize
        const embedding = await indexSegment(seg);

        // Send segment + embedding to main for disk storage
        if (embedding && state.currentSessionId) {
          post('segment:save', {
            segment: { ...seg, sessionId: state.currentSessionId },
            embedding: Array.from(embedding)
          });
        }

        await maybeSummarize();
      }
      return;
    }

    if (msg?.type === 'flush') {
      await maybeSummarize();
      return;
    }

    if (msg?.type === 'query') {
      const { id, query, opts } = msg.payload;

      // Check if streaming is requested
      if (opts?.stream === true) {
        try {
          // First get context snippets (non-streaming part)
          const contextResult = await answerQueryFast(query, { ...opts, mode: 'qa' });
          const { snippets, cached, relevantSegments } = contextResult;
          const useExtra = opts.useExtra === true;

          // Build the prompt - unified comprehensive style for both modes
          const prompt = `You are an educational assistant helping students understand lecture material. ${
            useExtra
              ? 'You have access to class snippets AND your general knowledge to provide comprehensive answers.'
              : 'Answer based strictly on the class snippets provided.'
          }

Query: ${query}

Class Snippets (from the lecture):
${snippets || '(No snippets available)'}

Instructions:
- Provide a comprehensive, educational answer that helps the student deeply understand the topic
- **Emphasize key terms**, formulas, and definitions using bold markdown
- Structure your answer with clear explanations:
  1. Start with the core concept or direct answer to the question
  2. Provide detailed explanation with context
  3. Include relevant examples or applications
  4. If applicable, explain the reasoning or derivation
${useExtra
  ? '- Use the class snippets to ground your answer in what was discussed in the lecture\n- Enhance with your general knowledge to provide additional context, explanations, or clarifications\n- Clearly distinguish lecture content from supplementary knowledge when relevant (e.g., "From the lecture..." vs "Additionally...")'
  : '- Use only information from the provided snippets\n- If the snippets don\'t contain enough information, explain what\'s available and what\'s missing\n- Do not add external knowledge beyond what\'s in the snippets'
}
- For mathematical content, present formulas clearly and explain the variables
- Be thorough and educational - prioritize helping the student learn over brevity

Your goal is to provide the kind of comprehensive answer a tutor would give, not a quick lookup.`;

          // Send initial metadata
          post('ai:query:start', { id, snippets, cached, useExtra });

          // Stream the response
          let fullAnswer = '';
          try {
            for await (const chunk of llmStreamCall('summarizeStream', prompt, buildPromptContext())) {
              fullAnswer += chunk;
              post('ai:query:chunk', { id, chunk });
            }
            // Send completion message
            post('ai:query:done', { id, answer: fullAnswer, mode: 'qa', snippets, cached, relevantSegments });
          } catch (streamError) {
            // If streaming fails, fall back to non-streaming
            post('ai:query:chunk', { id, chunk: '\n[Streaming failed, generating full response...]\n' });
            const fallbackAnswer = await llmCall('answerQuery', prompt, buildPromptContext());
            post('ai:query:done', { id, answer: fallbackAnswer, mode: 'qa', snippets, cached, relevantSegments });
          }
        } catch (e) {
          post('ai:query:error', { id, error: String(e?.message ?? e) });
        }
        return;
      }

      // Non-streaming mode (original behavior)
      const result = await answerQueryFast(query, opts);
      post('ai:query:result', { id, ...result });
      return;
    }

    if (msg?.type === 'lost-recap:request') {
      const requestId = msg.payload?.requestId;
      if (!requestId) return;
      const raw = msg.payload?.data || {};

      // Build transcript context from current segments
      const transcriptLines = state.segments
        .filter(seg => seg?.text && !seg.__context)
        .slice(-100) // Last 100 segments for context (avoid token limits)
        .map(seg => {
          const timestamp = fmtTs(seg.startMs);
          return `[${timestamp}] ${seg.text}`;
        });

      const transcriptContext = transcriptLines.length > 0
        ? transcriptLines.join('\n')
        : null;

      // If no transcript, return a helpful message
      if (!transcriptContext) {
        post('lost-recap:result', {
          requestId,
          success: true,
          result: JSON.stringify({
            summary: ["No transcript available yet - the lecture may have just started or recording hasn't begun."],
            prerequisites: [],
            steps: ["Start recording to capture the lecture content", "Once you have some transcript, use /imlost again to get a recap"],
            workedExample: null,
            selfCheck: []
          })
        });
        return;
      }

      // Calculate window size
      const windowMinutes = state.segments.length > 0
        ? Math.max(1, Math.round((state.segments[state.segments.length - 1]?.endMs - state.segments[0]?.startMs) / 60000))
        : 5;

      // Build the user prompt with context - matching the format from lostPrompts.js
      const userInstructions = raw.userPrompt || '';
      const fullUserPrompt = `Context: Live lecture session.
Student is feeling lost and requested a recap.${userInstructions ? `\nStudent's specific request: "${userInstructions}"` : ''}

Summarize the last ${windowMinutes} minute(s) of content to help the student catch up.

Transcript excerpt (chronological):
${transcriptContext}

Deliverables (respond ONLY in JSON matching this schema):
{
  "summary": ["Plain-language recap bullet (3-6 total) - what was covered"],
  "prerequisites": ["Concepts the student should review to understand this better, reference earlier topics if mentioned"],
  "steps": ["Step-by-step explanation of the main idea or concept being taught"],
  "workedExample": {
    "title": "Short title of example if applicable",
    "steps": ["step 1", "step 2"],
    "answer": "final answer or takeaway"
  },
  "selfCheck": [
    { "question": "short question to test understanding", "answer": "short answer" }
  ]
}

IMPORTANT:
- If math/code is involved, use LaTeX (wrap in $...$) or monospace formatting.
- Keep answers concise and grounded strictly in the provided transcript.
- If no worked example is applicable, set workedExample to null.
- Provide 1-3 self-check questions to help the student verify understanding.`;

      const systemPrompt = raw.systemPrompt ||
        'You are a patient tutor helping a student who got lost during a lecture. ' +
        'Explain concepts clearly in short steps, define any jargon, ' +
        'and match an 8th–10th grade reading level unless technical precision is essential. ' +
        'Be encouraging and help the student feel they can catch up.';

      const job = {
        systemPrompt,
        userPrompt: fullUserPrompt,
        temperature: typeof raw.temperature === 'number' ? raw.temperature : 0.22,
        responseFormat: { type: 'json_object' },
      };
      try {
        const result = await llmCall('lostRecap', job);
        post('lost-recap:result', { requestId, success: true, result });
      } catch (error) {
        post('lost-recap:result', {
          requestId,
          success: false,
          error: String(error?.message ?? error),
        });
      }
      return;
    }
  } catch (e) {
    post('ai:error', { where: 'onmessage', messages: String(e?.message ?? e) });
  }
});
