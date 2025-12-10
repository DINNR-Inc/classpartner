// src/main/windows/transparency.js
// Window transparency utilities

const Store = require('electron-store');
const { windows } = require('../core/state');

const store = new Store();

/**
 * Get transparency percentage from settings
 * @returns {number} Transparency percentage (0-100)
 */
function getTransparencyPercent() {
  const general = store.get('generalSettings') || {};
  const raw = typeof general.transparency === 'number' ? general.transparency : 0;
  const clamped = Math.max(0, Math.min(100, raw));
  return clamped;
}

/**
 * Get target opacity for overlay window
 * @returns {number} Opacity value (0-1)
 */
function getOverlayTargetOpacity() {
  const percent = getTransparencyPercent();
  const opacity = 1 - percent / 100;
  return Math.max(0, Math.min(1, opacity));
}

/**
 * Apply transparency setting to overlay window
 */
function applyOverlayTransparency() {
  if (!windows.overlay || windows.overlay.isDestroyed()) return;
  const opacity = getOverlayTargetOpacity();
  windows.overlay.setOpacity(opacity);
}

module.exports = {
  getTransparencyPercent,
  getOverlayTargetOpacity,
  applyOverlayTransparency,
};
