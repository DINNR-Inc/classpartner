// src/main/lifecycle/appReady.js
// Application ready initialization

const { app, nativeImage, session } = require('electron');
const path = require('node:path');
const { loadEnv } = require('../core/environment');
const { startProxyServer } = require('../services/proxyServerService');
const { registerProtocolHandler } = require('../protocol/customProtocol');
const { setupIpcHandlers } = require('../ipc');
const { createDashboardWindow } = require('../windows/dashboard');
const { createOverlayWindow } = require('../windows/overlay');
const { registerGlobalShortcuts } = require('./shortcuts');
const { initMain } = require('electron-audio-loopback');

/**
 * Handle app ready event
 */
async function handleAppReady() {
  // IMPORTANT: Load .env first before using any environment variables
  loadEnv(app);

  // Initialize electron-audio-loopback for system audio capture on macOS/Windows/Linux
  initMain();

  // Start proxy server for API key protection
  await startProxyServer();

  // Set dock icon on macOS
  // Use PNG for development mode (Electron 38 has issues with .icns in dev)
  if (process.platform === 'darwin' && app.dock) {
    try {
      const iconPath = path.join(__dirname, '..', '..', '..', 'assets', 'CLASSPARTNER.png');
      console.log('[Dock Icon] Using PNG for dev mode:', iconPath);

      const dockImage = nativeImage.createFromPath(iconPath);

      if (dockImage.isEmpty()) {
        console.error('[Dock Icon] PNG image is empty or corrupt');
      } else {
        app.dock.setIcon(dockImage);
        console.log('[Dock Icon] ✅ Dock icon set successfully');
      }
    } catch (err) {
      console.warn('[Dock Icon] Failed to set dock icon:', err);
    }
  }

  // Register custom protocol for serving static Next.js files in production
  registerProtocolHandler();

  // Setup IPC handlers
  setupIpcHandlers();

  // Setup media permissions for screen/audio capture
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    const allowedPermissions = ['media', 'mediaKeySystem', 'display-capture'];
    if (allowedPermissions.includes(permission)) {
      console.log(`[Permissions] Granting permission: ${permission}`);
      callback(true);
    } else {
      console.warn(`[Permissions] Denying permission: ${permission}`);
      callback(false);
    }
  });

  session.defaultSession.setPermissionCheckHandler((webContents, permission, requestingOrigin, details) => {
    const allowedPermissions = ['media', 'mediaKeySystem', 'display-capture'];
    if (allowedPermissions.includes(permission)) {
      return true;
    }
    return false;
  });

  // Create dashboard window on start
  createDashboardWindow();

  // Optionally create overlay window if env var is set
  if (process.env.OPEN_OVERLAY_ON_START === '1') {
    createOverlayWindow();
  }

  // Register global shortcuts
  registerGlobalShortcuts();
}

module.exports = { handleAppReady };
