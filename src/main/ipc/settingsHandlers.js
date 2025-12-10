// src/main/ipc/settingsHandlers.js
// Settings and version IPC handlers

const { ipcMain, app } = require('electron');
const Store = require('electron-store');
const { sendToAll } = require('../utils/messaging');
const { applyOverlayTransparency } = require('../windows/transparency');

const store = new Store();

/**
 * Setup settings IPC handlers
 */
function setupSettingsHandlers() {
  ipcMain.handle('get-app-version', () => app.getVersion());

  ipcMain.handle('get-settings', () => store.store);

  ipcMain.handle('update-settings', (_e, settings) => {
    Object.keys(settings).forEach((k) => store.set(k, settings[k]));
    const snapshot = store.store;
    sendToAll('settings:updated', snapshot);
    if (settings?.generalSettings) {
      applyOverlayTransparency();
    }
    return snapshot;
  });
}

module.exports = { setupSettingsHandlers };
