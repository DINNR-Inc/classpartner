// src/main/core/state.js
// Global application state

/**
 * Application windows
 */
const windows = {
  overlay: null,
  dashboard: null,
};

/**
 * Services
 */
const services = {
  deepgram: null,
  aiPipeline: null,
  transcriptStorage: null,
  proxyServer: null,
  nextServer: null,
  docAnalysisProvider: null,
};

/**
 * Current session state
 */
const session = {
  currentSessionId: null,
  currentSessionMeta: { classId: null, recordId: null },
  currentSessionStartedAt: null,
};

/**
 * Document analysis state
 */
const docAnalysisState = {
  busy: false,
};

/**
 * Pending context ingestion requests
 */
const pendingContextIngest = new Map();

module.exports = {
  windows,
  services,
  session,
  docAnalysisState,
  pendingContextIngest,
};
