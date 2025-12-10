// src/main/lifecycle/appReady.js
// Application ready initialization

const { app, nativeImage } = require('electron');
const path = require('node:path');
const { loadEnv } = require('../core/environment');
const { startProxyServer } = require('../services/proxyServerService');
const { registerProtocolHandler } = require('../protocol/customProtocol');
const { setupIpcHandlers } = require('../ipc');
const { createDashboardWindow } = require('../windows/dashboard');
const { createOverlayWindow } = require('../windows/overlay');
const { registerGlobalShortcuts } = require('./shortcuts');

/**
 * Handle app ready event
 */
async function handleAppReady() {
  // IMPORTANT: Load .env first before using any environment variables
  loadEnv(app);

  // Start proxy server for API key protection
  await startProxyServer();

  // Set dock icon on macOS
  if (process.platform === 'darwin' && app.dock) {
    try {
      const iconPath = path.join(__dirname, '..', '..', '..', 'assets', 'CLASSPARTNER.png');
      const icon = nativeImage.createFromPath(iconPath);
      if (!icon.isEmpty()) {
        app.dock.setIcon(icon);
      }
    } catch (err) {
      console.warn('[Dock Icon] Failed to set dock icon:', err);
    }
  }

  // Register custom protocol for serving static Next.js files in production
  registerProtocolHandler();

  // Setup IPC handlers
  setupIpcHandlers();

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
