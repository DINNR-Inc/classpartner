// src/main/windows/dashboard.js
// Dashboard window management

const { BrowserWindow, shell, app } = require('electron');
const path = require('node:path');
const Store = require('electron-store');
const { windows } = require('../core/state');
const { isDev, PRELOAD } = require('../core/constants');
const { getNextServerUrl } = require('../services/nextServerService');

const store = new Store();

/**
 * Create dashboard window (Next.js UI)
 * @returns {BrowserWindow} Dashboard window instance
 */
function createDashboardWindow() {
  if (windows.dashboard && !windows.dashboard.isDestroyed()) return windows.dashboard;

  const saved = store.get('dashboardBounds', { width: 1280, height: 800 });
  // Use PNG for development mode
  const iconPath = path.join(__dirname, '..', '..', '..', 'assets', 'CLASSPARTNER.png');

  windows.dashboard = new BrowserWindow({
    ...saved,
    title: 'Classpartner',
    backgroundColor: '#0b0b0b',
    icon: iconPath,
    show: false,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev && (process.env.RENDERER_URL || '').startsWith('http')) {
    // Dev mode: use external dev server
    windows.dashboard.loadURL(process.env.RENDERER_URL); // http://localhost:3001
  } else {
    // Production: use standalone Next.js server
    const nextUrl = getNextServerUrl();
    if (!nextUrl) {
      console.error('[Dashboard] Next.js server not available!');
      app.quit();
      return null;
    }
    console.log('[Dashboard] Loading from Next.js server:', nextUrl);
    windows.dashboard.loadURL(nextUrl);
  }

  windows.dashboard.once('ready-to-show', () => windows.dashboard.show());
  windows.dashboard.on('resized', () => store.set('dashboardBounds', windows.dashboard.getBounds()));
  windows.dashboard.on('moved', () => store.set('dashboardBounds', windows.dashboard.getBounds()));
  windows.dashboard.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });
  windows.dashboard.on('closed', () => {
    windows.dashboard = null;
  });
  return windows.dashboard;
}

module.exports = { createDashboardWindow };
