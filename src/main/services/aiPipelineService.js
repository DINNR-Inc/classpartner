// src/main/services/aiPipelineService.js
// AI Pipeline service initialization and worker message handlers

const Store = require('electron-store');
const { AIPipeline } = require('../../services/ai/pipeline');
const { services, session, pendingContextIngest } = require('../core/state');
const { MODEL_CONTEXT_KEY } = require('../core/constants');
const { sendToAll } = require('../utils/messaging');
const { persistAiAnalysis } = require('../utils/aiPersistence');
const { ensureTranscriptStorage } = require('./storageService');

const store = new Store();

/**
 * Get model context settings from store
 * @returns {Object} Model context settings
 */
function getModelContextSettings() {
  const stored = store.get(MODEL_CONTEXT_KEY);
  if (stored && typeof stored === 'object') {
    return stored;
  }
  return {
    globalGuidelines:
      'Summarise the lecture in clear sections: recap previous material, key concepts, demonstrations, and next steps. Highlight equations or definitions explicitly and list action items.',
    includeActionItems: true,
    emphasiseKeyTerms: true,
    classContexts: {},
  };
}

/**
 * Ensure AI pipeline is initialized
 */
function ensureAiPipeline() {
  if (services.aiPipeline) return;
  services.aiPipeline = new AIPipeline({
    summaryWindowMs: Number(process.env.AI_SUMMARY_WINDOW_MS || 60_000),
    minSummarizeEveryMs: Number(process.env.AI_MIN_SUMMARIZE_EVERY_MS || 45_000),
  });

  services.aiPipeline.setProviderConfig({
    provider: process.env.AI_PROVIDER || 'hybrid-gemini',
    geminiApiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    openaiApiKey: process.env.OPENAI_API_KEY,
    openaiBaseUrl: process.env.OPENAI_BASE_URL,
    openaiModel: process.env.OPENAI_MODEL,
    openrouterApiKey: process.env.OPENROUTER_API_KEY,
    baseUrl: process.env.OPENROUTER_BASE,
    model: process.env.OPENROUTER_MODEL,
    referer: process.env.OPENROUTER_REFERER || 'http://localhost',
    title: process.env.OPENROUTER_TITLE || 'Classroom Assistant',
  });

  services.aiPipeline.on('update', (payload) => {
    sendToAll('ai:update', payload);
    persistAiAnalysis(payload);
  });
  services.aiPipeline.on('log', (payload) => {
    console.log('[AI PIPELINE][log]', payload);
    sendToAll('ai:log', payload);
  });
  services.aiPipeline.on('error', (e) => sendToAll('ai:error', { message: String(e?.message ?? e) }));

  // Setup worker message handlers
  setupAiWorkerMessageHandlers();

  services.aiPipeline.setModelContext(getModelContextSettings());
}

/**
 * Setup AI worker message handlers
 */
function setupAiWorkerMessageHandlers() {
  services.aiPipeline.worker.on('message', (msg) => {
    // Segment save handler
    if (msg?.type === 'segment:save') {
      const { segment, embedding } = msg.payload;
      ensureTranscriptStorage();
      if (services.transcriptStorage && segment) {
        try {
          const embeddingArray = embedding ? new Float32Array(embedding) : null;
          services.transcriptStorage.saveSegment(segment, embeddingArray);
        } catch (e) {
          console.error('[STORAGE] Failed to save segment:', e);
        }
      }
    }

    // Disk search handler
    if (msg?.type === 'disk-search:request') {
      const { requestId, sessionId, queryEmbedding, limit, excludeIds } = msg.payload;
      try {
        ensureTranscriptStorage();
        const qVec = new Float32Array(queryEmbedding);
        const results = services.transcriptStorage.searchSimilar(sessionId, qVec, limit, excludeIds);
        services.aiPipeline.worker.postMessage({
          type: 'disk-search:result',
          payload: { requestId, results },
        });
      } catch (e) {
        console.error('[STORAGE] Disk search failed:', e);
        services.aiPipeline.worker.postMessage({
          type: 'disk-search:result',
          payload: { requestId, results: [] },
        });
      }
    }

    // Context save handler
    if (msg?.type === 'context:save') {
      handleContextSave(msg.payload);
    }

    // Class context primer handler
    if (msg?.type === 'class-context:primer:request') {
      const { requestId, classId, limit } = msg.payload || {};
      ensureTranscriptStorage();
      let segments = [];
      if (classId) {
        try {
          segments = services.transcriptStorage.getClassContextPrimer(classId, limit ?? 5);
        } catch (error) {
          console.error('[ClassContext] Primer fetch failed:', error);
        }
      }
      services.aiPipeline.worker.postMessage({
        type: 'class-context:primer:result',
        payload: { requestId, classId, segments },
      });
    }

    // Class context search handler
    if (msg?.type === 'class-context:search:request') {
      const { requestId, classId, queryEmbedding, limit, excludeIds } = msg.payload || {};
      ensureTranscriptStorage();
      let results = [];
      if (classId && Array.isArray(queryEmbedding)) {
        try {
          const qVec = new Float32Array(queryEmbedding);
          results = services.transcriptStorage.searchSimilarClass(classId, qVec, limit ?? 6, excludeIds ?? []);
        } catch (error) {
          console.error('[ClassContext] Search failed:', error);
          results = [];
        }
      }
      services.aiPipeline.worker.postMessage({
        type: 'class-context:search:result',
        payload: { requestId, results },
      });
    }
  });
}

/**
 * Handle context save from AI worker
 * @param {Object} payload - Context save payload
 */
function handleContextSave(payload) {
  const { requestId, classId, sourceId, segments, error } = payload || {};
  const pending = pendingContextIngest.get(requestId);
  if (!pending) return;
  pendingContextIngest.delete(requestId);
  clearTimeout(pending.timeout);

  ensureTranscriptStorage();
  if (error) {
    console.error('[ClassContext] Failed to embed context segments:', error);
    try {
      services.transcriptStorage.deleteClassContextSource(sourceId);
    } catch (err) {
      console.warn('[ClassContext] Cleanup after failure failed:', err);
    }
    pending.reject(new Error(error));
    return;
  }

  try {
    const prepared = (segments || []).map((seg) => ({
      id: seg.id,
      orderIndex: seg.orderIndex ?? 0,
      text: seg.text,
      metadata: seg.metadata || null,
      embedding: Array.isArray(seg.embedding) ? new Float32Array(seg.embedding) : null,
    }));
    services.transcriptStorage.saveClassContextSegments(sourceId, classId, prepared);
    pending.resolve({ segmentsSaved: prepared.length });
  } catch (err) {
    console.error('[ClassContext] Failed to persist context segments:', err);
    try {
      services.transcriptStorage.deleteClassContextSource(sourceId);
    } catch (cleanupErr) {
      console.warn('[ClassContext] Cleanup after persist failure failed:', cleanupErr);
    }
    pending.reject(err);
  }
}

module.exports = {
  getModelContextSettings,
  ensureAiPipeline,
};
