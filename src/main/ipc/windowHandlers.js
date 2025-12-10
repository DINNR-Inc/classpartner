// src/main/ipc/windowHandlers.js
// Window control IPC handlers

const { ipcMain } = require('electron');
const { windows } = require('../core/state');
const { createOverlayWindow } = require('../windows/overlay');
const { createDashboardWindow } = require('../windows/dashboard');

/**
 * Setup window control IPC handlers
 */
function setupWindowHandlers() {
  // Overlay window controls
  ipcMain.handle('window-close', () => {
    windows.overlay?.close();
  });

  ipcMain.handle('window-minimize', () => {
    windows.overlay?.minimize();
  });

  ipcMain.handle('toggle-always-on-top', () => {
    if (!windows.overlay) return false;
    const current = windows.overlay.isAlwaysOnTop();
    windows.overlay.setAlwaysOnTop(!current);
    return !current;
  });

  ipcMain.handle('is-always-on-top', () => (windows.overlay ? windows.overlay.isAlwaysOnTop() : false));

  ipcMain.handle('get-window-bounds', () => (windows.overlay ? windows.overlay.getBounds() : null));

  ipcMain.handle('window-toggle-maximize', () => {
    if (!windows.overlay) return false;
    if (windows.overlay.isMaximized()) {
      windows.overlay.unmaximize();
      return false;
    }
    windows.overlay.maximize();
    return true;
  });

  ipcMain.handle('window-is-maximized', () => (windows.overlay ? windows.overlay.isMaximized() : false));

  ipcMain.on('window-resize', (_e, w, h) => windows.overlay && windows.overlay.setSize(Math.round(w), Math.round(h)));

  // From Dashboard: open/toggle overlay
  ipcMain.handle('overlay:show', () => {
    const w = createOverlayWindow();
    w.show();
    w.focus();
  });

  ipcMain.handle('overlay:toggle', () => {
    if (!windows.overlay) return createOverlayWindow();
    if (windows.overlay.isVisible()) windows.overlay.hide();
    else windows.overlay.show();
  });

  // Open/focus Dashboard (if you need to call from overlay)
  ipcMain.handle('dashboard:open', () => {
    const w = createDashboardWindow();
    if (w.isMinimized()) w.restore();
    w.show();
    w.focus();
  });

  // Dev tools
  ipcMain.handle('open-dev-tools', () => {
    if (windows.dashboard) windows.dashboard.webContents.openDevTools({ mode: 'detach' });
    else if (windows.overlay) windows.overlay.webContents.openDevTools({ mode: 'detach' });
  });
}

module.exports = { setupWindowHandlers };
