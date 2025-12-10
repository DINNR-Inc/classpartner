// src/main/ipc/qaHandlers.js
// Q&A interaction IPC handlers

const { ipcMain } = require('electron');
const { ensureTranscriptStorage } = require('../services/storageService');
const { services } = require('../core/state');

/**
 * Setup Q&A IPC handlers
 */
function setupQaHandlers() {
  // Get Q&A interactions by session
  ipcMain.handle('storage:qa:get-by-session', (_evt, sessionId) => {
    try {
      if (!sessionId) return { success: false, error: 'sessionId is required' };
      ensureTranscriptStorage();
      const interactions = services.transcriptStorage.getQAInteractionsBySession(sessionId);
      return { success: true, interactions };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // Get Q&A interactions by record
  ipcMain.handle('storage:qa:get-by-record', (_evt, recordId) => {
    try {
      if (!recordId) return { success: false, error: 'recordId is required' };
      ensureTranscriptStorage();
      const interactions = services.transcriptStorage.getQAInteractionsByRecord(recordId);
      return { success: true, interactions };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });
}

module.exports = { setupQaHandlers };
