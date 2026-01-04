// src/main/ipc/settingsHandlers.js
// Settings and version IPC handlers

const { ipcMain, app } = require('electron');
const Store = require('electron-store');
const { sendToAll } = require('../utils/messaging');
const { applyOverlayTransparency } = require('../windows/transparency');
const { AUDIO_MODE_KEY, SELECTED_MICROPHONE_KEY, AudioCaptureMode } = require('../core/constants');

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

  // Audio mode settings
  ipcMain.handle('audio:get-mode', () => {
    return store.get(AUDIO_MODE_KEY, AudioCaptureMode.MICROPHONE);
  });

  ipcMain.handle('audio:set-mode', (_e, mode) => {
    if (mode !== AudioCaptureMode.SYSTEM && mode !== AudioCaptureMode.MICROPHONE) {
      throw new Error(`Invalid audio mode: ${mode}`);
    }
    store.set(AUDIO_MODE_KEY, mode);
    sendToAll('audio:mode-changed', mode);
    return mode;
  });

  ipcMain.handle('audio:get-selected-microphone', () => {
    return store.get(SELECTED_MICROPHONE_KEY, null);
  });

  ipcMain.handle('audio:set-selected-microphone', (_e, deviceId) => {
    store.set(SELECTED_MICROPHONE_KEY, deviceId);
    sendToAll('audio:microphone-changed', deviceId);
    return deviceId;
  });
}

module.exports = { setupSettingsHandlers };
