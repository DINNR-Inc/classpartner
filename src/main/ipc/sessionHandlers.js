// src/main/ipc/sessionHandlers.js
// Session management IPC handlers

const { ipcMain } = require('electron');
const { services, session } = require('../core/state');
const { ensureTranscriptStorage } = require('../services/storageService');

/**
 * Setup session IPC handlers
 */
function setupSessionHandlers() {
  // Get current session
  ipcMain.handle('transcript:get-current-session', () => {
    if (!session.currentSessionId) {
      return { sessionId: null, classId: null, recordId: null, startedAt: null };
    }
    return {
      sessionId: session.currentSessionId,
      classId: session.currentSessionMeta.classId,
      recordId: session.currentSessionMeta.recordId,
      startedAt: session.currentSessionStartedAt,
    };
  });

  // Get all sessions
  ipcMain.handle('transcript:get-sessions', async (_evt, limit = 50) => {
    try {
      if (!services.transcriptStorage) {
        ensureTranscriptStorage();
      }
      const sessions = services.transcriptStorage.getAllSessions(limit);
      return { success: true, sessions };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // Get stats
  ipcMain.handle('transcript:get-stats', () => {
    try {
      if (!services.transcriptStorage) return { success: false, error: 'Storage not initialized' };
      const stats = services.transcriptStorage.getStats();
      return { success: true, stats };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // Debug: Check segments for a session
  ipcMain.handle('storage:debug:segments', (_evt, sessionId) => {
    try {
      if (!sessionId) return { success: false, error: 'sessionId is required' };
      ensureTranscriptStorage();
      const segments = services.transcriptStorage.getSegmentsBySession(sessionId);
      return {
        success: true,
        count: segments.length,
        firstFew: segments.slice(0, 3).map((s) => ({ text: s.text, startMs: s.startMs })),
      };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });
}

module.exports = { setupSessionHandlers };
