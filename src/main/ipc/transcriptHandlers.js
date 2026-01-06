// src/main/ipc/transcriptHandlers.js
// Transcript export and retrieval IPC handlers

const { ipcMain } = require('electron');
const { services } = require('../core/state');

/**
 * Setup transcript IPC handlers
 */
function setupTranscriptHandlers() {
  // Get full transcript
  ipcMain.handle('transcript:get-full', async (_evt, sessionId) => {
    try {
      if (!services.transcriptStorage) return { success: false, error: 'Storage not initialized' };
      const transcript = services.transcriptStorage.getFullTranscript(sessionId, true);
      const session = services.transcriptStorage.getSession(sessionId);
      return { success: true, transcript, session };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // Get transcript window
  ipcMain.handle('transcript:get-window', async (_evt, payload = {}) => {
    try {
      if (!services.transcriptStorage) {
        const { ensureTranscriptStorage } = require('../services/storageService');
        ensureTranscriptStorage();
      }
      const { session } = require('../core/state');
      const sessionId = payload.sessionId || session.currentSessionId;
      if (!sessionId) return { success: false, error: 'sessionId is required' };
      const options = {
        cutoffMs: typeof payload.cutoffMs === 'number' ? payload.cutoffMs : undefined,
        windowMs: typeof payload.windowMs === 'number' ? payload.windowMs : undefined,
        limit: typeof payload.limit === 'number' ? payload.limit : undefined,
        includePrereq: typeof payload.includePrereq === 'number' ? payload.includePrereq : undefined,
      };
      const segments = services.transcriptStorage.getSegmentsWindow(sessionId, options);
      const sessionData = services.transcriptStorage.getSession(sessionId);
      return { success: true, segments, session: sessionData };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // Export transcript
  ipcMain.handle('transcript:export', async (_evt, { sessionId, format }) => {
    try {
      if (!services.transcriptStorage) return { success: false, error: 'Storage not initialized' };

      let content;
      let filename = `transcript_${sessionId}`;
      let isBinary = false;

      switch (format) {
        case 'txt':
          content = services.transcriptStorage.exportAsText(sessionId);
          filename += '.txt';
          break;
        case 'md':
        case 'markdown':
          content = services.transcriptStorage.exportAsMarkdown(sessionId);
          filename += '.md';
          break;
        case 'json':
          content = services.transcriptStorage.exportAsJSON(sessionId);
          filename += '.json';
          break;
        case 'docx':
          content = await services.transcriptStorage.exportAsDOCX(sessionId);
          filename += '.docx';
          isBinary = true;
          // Convert buffer to array for IPC transfer
          content = Array.from(content);
          break;
        default:
          return { success: false, error: 'Invalid format. Use txt, md, json, or docx' };
      }

      return { success: true, content, filename, isBinary };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // Update segment text (for spell-checked corrections)
  ipcMain.handle('transcript:update-segment-text', async (_evt, { segmentIds, text }) => {
    try {
      if (!services.transcriptStorage) return { success: false, error: 'Storage not initialized' };
      if (!Array.isArray(segmentIds) || segmentIds.length === 0) {
        return { success: false, error: 'segmentIds must be a non-empty array' };
      }
      if (typeof text !== 'string') {
        return { success: false, error: 'text must be a string' };
      }

      services.transcriptStorage.updateSegmentText(segmentIds, text);
      return { success: true, updatedCount: segmentIds.length };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });
}

module.exports = { setupTranscriptHandlers };
