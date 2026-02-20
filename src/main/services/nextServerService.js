// src/main/services/nextServerService.js
// Next.js server service management

const NextServer = require('../../services/nextServer');
const { services } = require('../core/state');

/**
 * Start Next.js standalone server
 * @returns {Promise<number>} - Port number
 */
async function startNextServer() {
  services.nextServer = new NextServer({ preferredPort: 3001 });
  const port = await services.nextServer.start();
  console.log('[MAIN] Next.js server started on port', port);
  return port;
}

/**
 * Stop Next.js server
 * @returns {Promise<void>}
 */
async function stopNextServer() {
  if (services.nextServer) {
    await services.nextServer.stop();
    services.nextServer = null;
  }
}

/**
 * Get the Next.js server URL
 * @returns {string|null}
 */
function getNextServerUrl() {
  return services.nextServer?.getUrl() || null;
}

module.exports = {
  startNextServer,
  stopNextServer,
  getNextServerUrl,
};
