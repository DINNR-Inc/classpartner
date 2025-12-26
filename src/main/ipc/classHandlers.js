// src/main/ipc/classHandlers.js
// Class management IPC handlers

const { ipcMain } = require('electron');
const Store = require('electron-store');
const { ensureTranscriptStorage } = require('../services/storageService');
const { services } = require('../core/state');

const store = new Store();

/**
 * Setup class IPC handlers
 */
function setupClassHandlers() {
  // List classes
  ipcMain.handle('storage:classes:list', () => {
    try {
      ensureTranscriptStorage();
      const classes = services.transcriptStorage.listClasses();
      return { success: true, classes };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // Save class
  ipcMain.handle('storage:classes:save', (_evt, payload) => {
    try {
      if (!payload?.id || !payload?.name) {
        return { success: false, error: 'Class id and name are required' };
      }
      ensureTranscriptStorage();
      const saved = services.transcriptStorage.upsertClass(payload);
      return { success: true, class: saved };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // Delete class
  ipcMain.handle('storage:classes:delete', (_evt, classId) => {
    console.log('[IPC] storage:classes:delete called with:', classId);
    try {
      if (!classId) return { success: false, error: 'classId is required' };
      ensureTranscriptStorage();
      console.log('[IPC] Calling transcriptStorage.deleteClass...');
      services.transcriptStorage.deleteClass(classId);
      console.log('[IPC] Class deleted successfully');
      return { success: true };
    } catch (e) {
      console.error('[IPC] storage:classes:delete error:', e);
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // Archive class
  ipcMain.handle('storage:classes:archive', (_evt, { classId, archived = true }) => {
    try {
      if (!classId) return { success: false, error: 'classId is required' };
      ensureTranscriptStorage();
      const updated = services.transcriptStorage.archiveClass(classId, archived);
      return { success: true, class: updated };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // Update class settings
  ipcMain.handle('storage:classes:update-settings', (_evt, payload) => {
    try {
      if (!payload?.id) return { success: false, error: 'Class id is required' };
      ensureTranscriptStorage();
      const { id, ...settings } = payload;
      const updated = services.transcriptStorage.updateClassSettings(id, settings);
      return { success: true, class: updated };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });

  // Set active class (for overlay context)
  ipcMain.handle('storage:classes:set-active', (_evt, classId) => {
    try {
      if (!classId) return { success: false, error: 'classId is required' };
      store.set('lastUsedClassId', classId);
      console.log('[MAIN] Active class set:', classId);
      return { success: true };
    } catch (e) {
      return { success: false, error: String(e?.message ?? e) };
    }
  });
}

module.exports = { setupClassHandlers };
