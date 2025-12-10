// src/main/utils/messaging.js
// Inter-process communication utilities

const { windows } = require('../core/state');

/**
 * Send message to all renderer processes (overlay and dashboard)
 * @param {string} channel - IPC channel name
 * @param {any} payload - Data to send
 */
function sendToAll(channel, payload) {
  if (windows.overlay && !windows.overlay.isDestroyed()) {
    windows.overlay.webContents.send(channel, payload);
  }
  if (windows.dashboard && !windows.dashboard.isDestroyed()) {
    windows.dashboard.webContents.send(channel, payload);
  }
}

module.exports = { sendToAll };
