// src/main/ipc/transcriptionRecordHandlers.js
// Transcription record management IPC handlers

const { ipcMain } = require('electron');
const { ensureTranscriptStorage } = require('../services/storageService');
const { services } = require('../core/state');

/**
 * Setup transcription record IPC handlers
 */
function setupTranscriptionRecordHandlers() {
  // List transcription records
  ipcMain.handle('storage:transcriptions:list', (_evt, opts = {}) => {
    try {
      ensureTranscriptStorage();
      const records = services.transcriptStorage.listTranscriptionRecords({
        classId: opts.classId ?? null,
        limit: opts.limit ?? 100,
      });
      return { success: true, records };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // Save transcription record
  ipcMain.handle('storage:transcriptions:save', (_evt, payload) => {
    try {
      if (!payload?.id || !payload?.title) {
        return { success: false, error: 'Transcription id and title are required' };
      }
      ensureTranscriptStorage();
      const saved = services.transcriptStorage.upsertTranscriptionRecord(payload);
      return { success: true, record: saved };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // Get transcription record
  ipcMain.handle('storage:transcriptions:get', (_evt, id) => {
    try {
      if (!id) return { success: false, error: 'id is required' };
      ensureTranscriptStorage();
      const record = services.transcriptStorage.getTranscriptionRecord(id);
      if (!record) return { success: false, error: 'Not found' };

      console.log('[IPC] Loading transcription:', {
        id,
        sessionId: record.sessionId,
        hasContent: Boolean(record.content),
        contentLength: record.content?.length ?? 0,
      });

      // Hydrate full transcript and segments if sessionId exists
      if (record.sessionId) {
        if (!record.content) {
          try {
            const transcript = services.transcriptStorage.getFullTranscript(record.sessionId, false);
            console.log('[IPC] Hydrated transcript, length:', transcript?.length ?? 0);
            record.content = transcript;
            record.fullText = transcript;
          } catch (error) {
            console.warn('[TranscriptStorage] Failed to hydrate full transcript for', id, error);
          }
        }

        // Also include segments
        try {
          const segments = services.transcriptStorage.getSegmentsBySession(record.sessionId);
          console.log('[IPC] Loaded segments:', segments.length);
          record.segments = segments.map((seg) => ({
            id: seg.id,
            text: seg.text,
            startMs: seg.startMs,
            endMs: seg.endMs,
          }));
        } catch (error) {
          console.warn('[TranscriptStorage] Failed to load segments for', id, error);
        }
      } else {
        console.warn('[IPC] No sessionId for record', id);
      }

      return { success: true, record };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // Delete transcription record
  ipcMain.handle('storage:transcriptions:delete', (_evt, id) => {
    console.log('[IPC] storage:transcriptions:delete called with:', id);
    try {
      if (!id) return { success: false, error: 'id is required' };
      ensureTranscriptStorage();
      console.log('[IPC] Calling transcriptStorage.deleteTranscriptionRecord...');
      services.transcriptStorage.deleteTranscriptionRecord(id);
      console.log('[IPC] Transcription deleted successfully');
      return { success: true };
    } catch (e) {
      console.error('[IPC] storage:transcriptions:delete error:', e);
      return { success: false, error: String(e?.message ?? e) };
    }
  });
}

module.exports = { setupTranscriptionRecordHandlers };
