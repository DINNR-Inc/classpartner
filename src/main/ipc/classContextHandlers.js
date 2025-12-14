// src/main/ipc/classContextHandlers.js
// Class context ingestion and search IPC handlers

const { ipcMain } = require('electron');
const { services, pendingContextIngest } = require('../core/state');
const { ensureTranscriptStorage } = require('../services/storageService');
const { ensureAiPipeline } = require('../services/aiPipelineService');
const { sendToAll } = require('../utils/messaging');
const { normalizeContextText, chunkClassContextText } = require('../utils/textProcessing');
const { hashText, generateContextSourceId } = require('../utils/idGenerators');

/**
 * Setup class context IPC handlers
 */
function setupClassContextHandlers() {
  // Ingest class context
  ipcMain.handle('class-context:ingest', async (_evt, payload) => {
    try {
      ensureTranscriptStorage();
      ensureAiPipeline();
      if (!payload || typeof payload !== 'object') {
        throw new Error('Invalid payload');
      }
      const { classId, fileName, text, metadata } = payload;
      if (!classId) throw new Error('classId is required');
      if (!fileName) throw new Error('fileName is required');

      const normalized = normalizeContextText(text);
      if (!normalized) throw new Error('No text extracted from document');

      const fileHash = hashText(normalized);
      const existing = services.transcriptStorage.getClassContextSourceByHash(classId, fileHash);
      if (existing) {
        return { success: true, duplicate: true, sourceId: existing.id, segments: 0 };
      }

      const chunks = chunkClassContextText(normalized, {
        maxChars: 900,
        minChars: 280,
        overlapSentences: 2,
      });

      if (!chunks.length) {
        throw new Error('Document did not yield any usable context chunks');
      }
      if (chunks.length > 2000) {
        throw new Error('Document is too large to ingest (exceeds 2000 chunks)');
      }

      const sourceId = generateContextSourceId();
      services.transcriptStorage.createClassContextSource({
        id: sourceId,
        classId,
        fileName,
        fileHash,
        metadata: {
          size: normalized.length,
          chunkCount: chunks.length,
          ...metadata,
        },
      });

      const segments = chunks.map((textChunk, index) => ({
        id: `${sourceId}_${index}`,
        orderIndex: index,
        text: textChunk,
        metadata: { source: fileName },
      }));

      const requestId = `ctxreq_${Math.random().toString(36).slice(2)}`;

      const ingestionResult = await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          pendingContextIngest.delete(requestId);
          try {
            services.transcriptStorage.deleteClassContextSource(sourceId);
          } catch (cleanupErr) {
            console.warn('[ClassContext] Cleanup after timeout failed:', cleanupErr);
          }
          reject(new Error('Timed out while processing document context'));
        }, 45_000);

        pendingContextIngest.set(requestId, {
          resolve,
          reject,
          timeout,
          classId,
          sourceId,
        });

        services.aiPipeline.worker.postMessage({
          type: 'context:add',
          payload: {
            requestId,
            classId,
            sourceId,
            segments,
          },
        });
      });

      return {
        success: true,
        sourceId,
        segments: ingestionResult.segmentsSaved,
      };
    } catch (error) {
      console.error('[ClassContext] Ingest handler failed:', error);
      return { success: false, error: String(error?.message ?? error) };
    }
  });

  // Get class context primer
  ipcMain.handle('class-context:primer', (_evt, payload = {}) => {
    try {
      ensureTranscriptStorage();
      const classId = typeof payload.classId === 'string' ? payload.classId : null;
      if (!classId) throw new Error('classId is required');
      const limit = typeof payload.limit === 'number' ? payload.limit : 5;
      const segments = services.transcriptStorage.getClassContextPrimer(classId, limit);
      return { success: true, segments };
    } catch (error) {
      console.error('[ClassContext] Primer handler failed:', error);
      return { success: false, error: String(error?.message ?? error) };
    }
  });

  // List class context sources
  ipcMain.handle('class-context:list', (_evt, payload) => {
    try {
      ensureTranscriptStorage();
      const classId = payload && typeof payload.classId === 'string' ? payload.classId : null;
      if (!classId) {
        throw new Error('classId is required');
      }
      const sources = services.transcriptStorage.getClassContextSources(classId);
      return { success: true, sources };
    } catch (error) {
      console.error('[ClassContext] List handler failed:', error);
      return { success: false, error: String(error?.message ?? error) };
    }
  });

  // Remove class context source
  ipcMain.handle('class-context:remove-source', (_evt, payload) => {
    try {
      ensureTranscriptStorage();
      const classId = payload && typeof payload.classId === 'string' ? payload.classId : null;
      const sourceId = payload && typeof payload.sourceId === 'string' ? payload.sourceId : null;
      if (!classId) throw new Error('classId is required');
      if (!sourceId) throw new Error('sourceId is required');

      services.transcriptStorage.deleteClassContextSource(sourceId);
      sendToAll('class-context:removed', { classId, sourceId });
      return { success: true };
    } catch (error) {
      console.error('[ClassContext] Remove handler failed:', error);
      return { success: false, error: String(error?.message ?? error) };
    }
  });

  // Get extracted content for a source (for preview)
  ipcMain.handle('class-context:get-content', (_evt, payload) => {
    try {
      ensureTranscriptStorage();
      const sourceId = payload && typeof payload.sourceId === 'string' ? payload.sourceId : null;
      if (!sourceId) throw new Error('sourceId is required');

      const segments = services.transcriptStorage.getSegmentsBySource(sourceId);
      // Reconstruct the full text from segments
      const content = segments
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .map((seg) => seg.text)
        .join('\n\n');

      return {
        success: true,
        content,
        segmentCount: segments.length,
        lineCount: content.split('\n').length,
      };
    } catch (error) {
      console.error('[ClassContext] Get content handler failed:', error);
      return { success: false, error: String(error?.message ?? error) };
    }
  });
}

module.exports = { setupClassContextHandlers };
