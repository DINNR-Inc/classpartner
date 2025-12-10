// src/main/lifecycle/shortcuts.js
// Global keyboard shortcuts

const { globalShortcut } = require('electron');
const { windows } = require('../core/state');
const { createOverlayWindow } = require('../windows/overlay');

/**
 * Register global keyboard shortcuts
 */
function registerGlobalShortcuts() {
  // Toggle overlay (Cmd/Ctrl + Shift + T)
  globalShortcut.register('CommandOrControl+Shift+T', () => {
    if (!windows.overlay) createOverlayWindow();
    else if (windows.overlay.isVisible()) windows.overlay.hide();
    else windows.overlay.show();
  });
}

/**
 * Unregister all global keyboard shortcuts
 */
function unregisterGlobalShortcuts() {
  globalShortcut.unregisterAll();
}

module.exports = {
  registerGlobalShortcuts,
  unregisterGlobalShortcuts,
};
