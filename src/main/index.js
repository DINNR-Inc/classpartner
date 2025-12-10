// src/main/index.js
// Main coordinator for refactored Electron main process
//
// This file coordinates initialization and lifecycle of the application
// The original monolithic index.js (1496 lines) has been refactored into:
//
// Structure:
// - main/
//   - core/               - Core state, configuration, environment
//     - environment.js
//     - constants.js
//     - state.js
//   - windows/            - Window management
//     - dashboard.js
//     - overlay.js
//     - transparency.js
//   - services/           - External services
//     - deepgramService.js
//     - aiPipelineService.js
//     - storageService.js
//     - proxyServerService.js
//     - docAnalysisService.js
//   - utils/              - Utilities
//     - messaging.js
//     - textProcessing.js
//     - idGenerators.js
//     - formatting.js
//     - aiPersistence.js
//   - ipc/                - IPC handlers
//     - windowHandlers.js
//     - settingsHandlers.js
//     - transcriptionHandlers.js
//     - aiHandlers.js
//     - transcriptHandlers.js
//     - sessionHandlers.js
//     - classHandlers.js
//     - transcriptionRecordHandlers.js
//     - qaHandlers.js
//     - modelContextHandlers.js
//     - classContextHandlers.js
//     - index.js (coordinator)
//   - protocol/           - Custom protocol
//     - customProtocol.js
//   - lifecycle/          - App lifecycle
//     - appReady.js
//     - appShutdown.js
//     - shortcuts.js
//   - index.js (this file)

const { app, BrowserWindow } = require('electron');
const { registerProtocolSchemes } = require('./protocol/customProtocol');
const { handleAppReady } = require('./lifecycle/appReady');
const { handleAppShutdown } = require('./lifecycle/appShutdown');
const { createDashboardWindow } = require('./windows/dashboard');

// Register custom protocol schemes (must be done before app.ready)
registerProtocolSchemes();

// App ready event
app.whenReady().then(handleAppReady);

// Window management
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (!BrowserWindow.getAllWindows().length) {
    createDashboardWindow();
  }
});

// App shutdown event
app.on('will-quit', handleAppShutdown);

// Export for external access if needed
module.exports = {
  handleAppReady,
  handleAppShutdown,
};
