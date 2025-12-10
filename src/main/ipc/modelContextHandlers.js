// src/main/ipc/modelContextHandlers.js
// Model context settings IPC handlers

const { ipcMain } = require('electron');
const Store = require('electron-store');
const { MODEL_CONTEXT_KEY } = require('../core/constants');
const { getModelContextSettings, ensureAiPipeline } = require('../services/aiPipelineService');

const store = new Store();

/**
 * Setup model context IPC handlers
 */
function setupModelContextHandlers() {
  // Get model context settings
  ipcMain.handle('model-context:get', () => {
    try {
      return { success: true, settings: getModelContextSettings() };
    } catch (error) {
      return { success: false, error: String(error?.message ?? error) };
    }
  });

  // Save model context settings
  ipcMain.handle('model-context:save', (_evt, settings) => {
    try {
      if (!settings || typeof settings !== 'object') {
        throw new Error('Invalid settings payload');
      }
      store.set(MODEL_CONTEXT_KEY, settings);
      ensureAiPipeline();
      const { services } = require('../core/state');
      services.aiPipeline?.setModelContext(getModelContextSettings());
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error?.message ?? error) };
    }
  });
}

module.exports = { setupModelContextHandlers };
