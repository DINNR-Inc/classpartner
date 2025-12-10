// src/main/windows/overlay.js
// Overlay window management

const { BrowserWindow, screen } = require('electron');
const path = require('node:path');
const Store = require('electron-store');
const { windows } = require('../core/state');
const { PRELOAD } = require('../core/constants');
const { getOverlayTargetOpacity } = require('./transparency');

const store = new Store();

/**
 * Create overlay window (frameless always-on-top widget)
 * @returns {BrowserWindow} Overlay window instance
 */
function createOverlayWindow() {
  if (windows.overlay && !windows.overlay.isDestroyed()) return windows.overlay;

  const { width: screenWidth } = screen.getPrimaryDisplay().workAreaSize;
  const savedBounds = store.get('overlayBounds', {
    x: screenWidth - 500,
    y: 20,
    width: 480,
    height: 800,
  });

  windows.overlay = new BrowserWindow({
    ...savedBounds,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    resizable: true,
    skipTaskbar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: PRELOAD,
    },
  });

  // Load overlay HTML
  windows.overlay.loadFile(path.join(__dirname, '..', '..', 'index.html'));

  windows.overlay.on('moved', () => store.set('overlayBounds', windows.overlay.getBounds()));
  windows.overlay.on('resized', () => store.set('overlayBounds', windows.overlay.getBounds()));
  windows.overlay.on('maximize', () => windows.overlay?.webContents.send('window:maximize-changed', true));
  windows.overlay.on('unmaximize', () => windows.overlay?.webContents.send('window:maximize-changed', false));
  windows.overlay.once('ready-to-show', () => {
    windows.overlay.show();
    const targetOpacity = getOverlayTargetOpacity();
    if (targetOpacity <= 0) {
      windows.overlay.setOpacity(0);
      return;
    }
    windows.overlay.setOpacity(0);
    let opacity = 0;
    const fadeIn = setInterval(() => {
      opacity = Math.min(targetOpacity, opacity + 0.1);
      windows.overlay.setOpacity(opacity);
      if (opacity >= targetOpacity) clearInterval(fadeIn);
    }, 30);
  });
  windows.overlay.on('closed', () => {
    windows.overlay = null;
  });
  return windows.overlay;
}

module.exports = { createOverlayWindow };
