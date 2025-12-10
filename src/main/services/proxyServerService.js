// src/main/services/proxyServerService.js
// Proxy server service management

const ProxyServer = require('../../proxy/server');
const { services } = require('../core/state');

/**
 * Start proxy server for API key protection
 * @returns {Promise<void>}
 */
async function startProxyServer() {
  try {
    services.proxyServer = new ProxyServer({
      port: 3500,
      deepgramKey: process.env.DEEPGRAM_API_KEY,
      openaiKey: process.env.OPENAI_API_KEY,
      geminiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
      openrouterKey: process.env.OPENROUTER_API_KEY,
      openrouterModel: process.env.OPENROUTER_MODEL,
      geminiModel: process.env.GEMINI_MODEL,
    });
    await services.proxyServer.start();
    console.log('[MAIN] Proxy server started on port', services.proxyServer.getPort());
  } catch (err) {
    console.error('[MAIN] Failed to start proxy server:', err);
  }
}

/**
 * Stop proxy server
 */
function stopProxyServer() {
  if (services.proxyServer) {
    services.proxyServer.stop();
    services.proxyServer = null;
  }
}

module.exports = {
  startProxyServer,
  stopProxyServer,
};
