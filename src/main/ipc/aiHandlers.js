// src/main/ipc/aiHandlers.js
// AI-related IPC handlers

const { ipcMain } = require('electron');
const { services, session } = require('../core/state');
const { ensureAiPipeline } = require('../services/aiPipelineService');
const { ensureTranscriptStorage } = require('../services/storageService');
const { ensureDocAnalysisProvider, isDocAnalysisBusy, setDocAnalysisBusy } = require('../services/docAnalysisService');

/**
 * Setup AI IPC handlers
 */
function setupAiHandlers() {
  // Get AI availability
  ipcMain.handle('get-ai-availability', () => {
    const configured = Boolean(process.env.AI_PROVIDER && process.env.OPENAI_API_KEY);
    return { configured, provider: process.env.AI_PROVIDER || null, model: process.env.OPENAI_MODEL || null };
  });

  // Force backup (debug)
  ipcMain.handle('ai:force-backup', () => {
    services.aiPipeline?.worker?.postMessage?.({ type: 'debug:forceBackup' });
  });

  // AI query
  ipcMain.handle('ai:query', async (_evt, { query, opts }) => {
    if (!services.aiPipeline) return { success: false, error: 'AI pipeline not ready' };
    try {
      const result = await services.aiPipeline.query(query, opts);

      // Save Q&A interaction to database
      if (result.answer && session.currentSessionId) {
        try {
          ensureTranscriptStorage();
          const qaInteraction = {
            sessionId: session.currentSessionId,
            recordId: session.currentSessionMeta?.recordId || null,
            question: query,
            answer: result.answer,
            context: result.context || null,
            markerMs: Date.now() - (session.currentSessionStartedAt || Date.now()),
            metadata: {
              relevantSegments: Array.isArray(result.relevantSegments) ? result.relevantSegments : [],
              segmentCount: result.relevantSegments?.length || 0,
              contextUsed: Boolean(result.context),
            },
          };
          services.transcriptStorage.saveQAInteraction(qaInteraction);
          console.log('[AI QUERY] Saved Q&A interaction for session:', session.currentSessionId);
        } catch (saveError) {
          console.error('[AI QUERY] Failed to save Q&A interaction:', saveError);
        }
      }

      return { success: true, ...result };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // AI streaming query - uses events to send chunks to renderer
  ipcMain.handle('ai:query-stream', async (evt, { query, opts, requestId }) => {
    if (!services.aiPipeline) {
      evt.sender.send('ai:stream-error', { requestId, error: 'AI pipeline not ready' });
      return { success: false, error: 'AI pipeline not ready' };
    }

    try {
      const result = await services.aiPipeline.queryStream(query, opts, {
        onStart: (metadata) => {
          evt.sender.send('ai:stream-start', { requestId, ...metadata });
        },
        onChunk: (chunk, fullText) => {
          evt.sender.send('ai:stream-chunk', { requestId, chunk, fullText });
        },
        onDone: (result) => {
          evt.sender.send('ai:stream-done', { requestId, ...result });

          // Save Q&A interaction to database
          if (result.answer && session.currentSessionId) {
            try {
              ensureTranscriptStorage();
              const qaInteraction = {
                sessionId: session.currentSessionId,
                recordId: session.currentSessionMeta?.recordId || null,
                question: query,
                answer: result.answer,
                context: result.context || null,
                markerMs: Date.now() - (session.currentSessionStartedAt || Date.now()),
                metadata: {
                  relevantSegments: Array.isArray(result.relevantSegments) ? result.relevantSegments : [],
                  segmentCount: result.relevantSegments?.length || 0,
                  contextUsed: Boolean(result.context),
                  streaming: true,
                },
              };
              services.transcriptStorage.saveQAInteraction(qaInteraction);
            } catch (saveError) {
              console.error('[AI STREAM] Failed to save Q&A interaction:', saveError);
            }
          }
        },
        onError: (error) => {
          evt.sender.send('ai:stream-error', { requestId, error: error.message });
        },
      });

      return { success: true, requestId };
    } catch (e) {
      evt.sender.send('ai:stream-error', { requestId, error: String(e?.message ?? e) });
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // Document analysis
  ipcMain.handle('ai:doc-analyse', async (_evt, payload = {}) => {
    try {
      const provider = ensureDocAnalysisProvider();
      if (!provider?.summarize) {
        throw new Error('OpenAI provider unavailable for document analysis');
      }
      if (isDocAnalysisBusy()) {
        return { success: false, busy: true, error: 'Document analysis currently running' };
      }
      setDocAnalysisBusy(true);
      try {
        const mode = typeof payload.type === 'string' ? payload.type : 'summary';
        const instructions = typeof payload.instructions === 'string' ? payload.instructions : '';

        if (mode === 'vision') {
          const dataUrl = typeof payload.dataUrl === 'string' ? payload.dataUrl : '';
          const prompt = typeof payload.prompt === 'string' ? payload.prompt : '';
          if (!dataUrl) throw new Error('Image data missing');
          const requestText = `${instructions ? `${instructions}\n\n` : ''}${prompt}\n\nImage data (base64): ${dataUrl}`;
          const content = await provider.summarize(requestText, {});
          return { success: true, content };
        }

        const rawText = typeof payload.text === 'string' ? payload.text : '';
        if (!rawText.trim()) throw new Error('No text provided for analysis');
        const truncated = rawText.length > 48000 ? `${rawText.slice(0, 48000)}…` : rawText;
        const context = {
          instructions,
          fileName: payload.fileName,
        };
        const content = await provider.summarize(truncated, context);
        return { success: true, content };
      } finally {
        setDocAnalysisBusy(false);
      }
    } catch (error) {
      return { success: false, error: String(error?.message ?? error) };
    }
  });

  // Lost recap
  ipcMain.handle('ai:lost-recap', async (_evt, payload = {}) => {
    try {
      ensureAiPipeline();
      if (!services.aiPipeline?.worker) throw new Error('AI pipeline not ready');

      const requestId = 'lost_' + Math.random().toString(36).slice(2);

      const result = await new Promise((resolve, reject) => {
        let timeout;
        const handler = (msg) => {
          if (msg?.type !== 'lost-recap:result') return;
          if (msg?.payload?.requestId !== requestId) return;
          cleanup();
          resolve(msg.payload);
        };

        const cleanup = () => {
          if (timeout) clearTimeout(timeout);
          services.aiPipeline.worker.off('message', handler);
        };

        timeout = setTimeout(() => {
          cleanup();
          reject(new Error('Lost recap request timed out'));
        }, 60_000);

        services.aiPipeline.worker.on('message', handler);
        services.aiPipeline.worker.postMessage({
          type: 'lost-recap:request',
          payload: { requestId, data: payload },
        });
      });

      return result;
    } catch (error) {
      return { success: false, error: String(error?.message ?? error) };
    }
  });

  // Transcript cleanup (uses lightweight MiniMax model)
  ipcMain.handle('ai:cleanup-transcript', async (_evt, payload = {}) => {
    try {
      const { cleanupTranscript } = require('../../services/ai/providers/providerFactory');
      const rawText = typeof payload.text === 'string' ? payload.text : '';

      if (!rawText.trim()) {
        return { success: false, error: 'No text provided for cleanup' };
      }

      console.log('[CLEANUP] Processing block with', rawText.length, 'chars');
      const result = await cleanupTranscript(rawText);
      return result;
    } catch (error) {
      console.error('[CLEANUP] Handler error:', error);
      return { success: false, error: String(error?.message ?? error) };
    }
  });

  // AI self-test
  ipcMain.handle('ai:selftest', async (_evt, payload = {}) => {
    if (!services.aiPipeline) return { success: false, error: 'aiPipeline not ready' };
    const segments = Array.isArray(payload?.segments)
      ? payload.segments
      : Array.isArray(payload)
        ? payload
        : [];
    if (!segments.length) {
      return { success: false, error: 'No segments provided for AI self-test' };
    }
    const validSegments = segments.filter(
      (seg) =>
        seg &&
        typeof seg.text === 'string' &&
        seg.text.trim().length > 0 &&
        typeof seg.startMs === 'number' &&
        typeof seg.endMs === 'number'
    );
    if (!validSegments.length) {
      return { success: false, error: 'Provided segments missing text/start/end timestamps' };
    }
    let gotUpdate = false,
      gotError = null;
    const onU = () => {
      gotUpdate = true;
    };
    const onE = (e) => {
      gotError = e;
    };
    services.aiPipeline.on('update', onU);
    services.aiPipeline.on('error', onE);
    validSegments.forEach((s) => services.aiPipeline.enqueueSegment(s));
    await new Promise((r) => setTimeout(r, 5000));
    services.aiPipeline.off('update', onU);
    services.aiPipeline.off('error', onE);
    if (gotError) return { success: false, error: String(gotError?.message ?? gotError) };
    if (gotUpdate) return { success: true, message: 'ai:update received' };
    return { success: false, error: 'No ai:update within 5s' };
  });
}

module.exports = { setupAiHandlers };
