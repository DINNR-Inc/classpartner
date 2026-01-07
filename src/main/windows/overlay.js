// src/main/windows/overlay.js
// Overlay window management

const { BrowserWindow, screen } = require('electron');
const path = require('node:path');
const Store = require('electron-store');
const { windows } = require('../core/state');
const { PRELOAD } = require('../core/constants');
const { getOverlayTargetOpacity } = require('./transparency');

const store = new Store();

// Overlay dev server URL (set this env var when running overlay in dev mode)
const OVERLAY_DEV_URL = process.env.OVERLAY_DEV_URL;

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

  // Use PNG for development mode
  const iconPath = path.join(__dirname, '..', '..', '..', 'assets', 'CLASSPARTNER.png');

  windows.overlay = new BrowserWindow({
    ...savedBounds,
    frame: true,
    titleBarStyle: 'hiddenInset', // Native macOS traffic lights
    transparent: false,
    alwaysOnTop: true,
    resizable: true,
    minWidth: 400,
    minHeight: 480,
    skipTaskbar: true,
    vibrancy: 'under-window', // Optional: adds macOS blur effect
    icon: iconPath,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: PRELOAD,
      // Enable screen/audio capture APIs
      enableWebRTC: true,
      webSecurity: true,
    },
  });

  // Load overlay - use dev server if available, otherwise load built files
  if (OVERLAY_DEV_URL) {
    windows.overlay.loadURL(OVERLAY_DEV_URL);
  } else {
    // Load from apps/overlay/dist (React overlay)
    const overlayPath = path.join(__dirname, '..', '..', '..', 'apps', 'overlay', 'dist', 'index.html');
    windows.overlay.loadFile(overlayPath);
  }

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
    // Send session:end to AI worker when overlay is closed
    const { services, session } = require('../core/state');
    if (services.aiPipeline?.worker) {
      services.aiPipeline.worker.postMessage({ type: 'session:end' });
    }
    // Clear session state
    session.currentSessionId = null;
    session.currentSessionMeta = { classId: null, recordId: null };
    session.currentSessionStartedAt = null;

    windows.overlay = null;
  });
  return windows.overlay;
}

module.exports = { createOverlayWindow };
