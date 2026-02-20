// src/main/protocol/customProtocol.js
// Custom protocol registration - NO LONGER NEEDED
// Next.js now runs as standalone server instead of static file serving

/**
 * Register custom protocol schemes as privileged (must be called before app.ready)
 * No longer needed - Next.js runs as standalone server
 */
function registerProtocolSchemes() {
  // No-op: Next.js standalone server handles all requests
}

/**
 * Register custom protocol handler for serving static Next.js files in production
 * No longer needed - Next.js runs as standalone server
 */
function registerProtocolHandler() {
  // No-op: Next.js standalone server handles all requests
}

module.exports = {
  registerProtocolSchemes,
  registerProtocolHandler,
};
