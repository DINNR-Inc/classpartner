// src/main/lifecycle/appShutdown.js
// Application shutdown cleanup

const { services } = require('../core/state');
const { unregisterGlobalShortcuts } = require('./shortcuts');
const { stopProxyServer } = require('../services/proxyServerService');
const { stopNextServer } = require('../services/nextServerService');

/**
 * Cleanup on app shutdown
 */
function handleAppShutdown() {
  // Unregister global shortcuts
  unregisterGlobalShortcuts();

  // Cleanup Deepgram service
  if (services.deepgram) {
    services.deepgram.destroy();
    services.deepgram = null;
  }

  // Cleanup AI pipeline
  if (services.aiPipeline) {
    services.aiPipeline.dispose();
    services.aiPipeline = null;
  }

  // Close transcript storage
  if (services.transcriptStorage) {
    services.transcriptStorage.close();
    services.transcriptStorage = null;
  }

  // Stop proxy server
  stopProxyServer();

  // Stop Next.js server
  stopNextServer();
}

module.exports = { handleAppShutdown };
