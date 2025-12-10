// src/main/services/docAnalysisService.js
// Document analysis provider service

const { createProvider } = require('../../services/ai/providers/providerFactory');
const { services, docAnalysisState } = require('../core/state');

/**
 * Ensure document analysis provider is initialized
 * @returns {Object|null} Document analysis provider or null if not available
 */
function ensureDocAnalysisProvider() {
  if (services.docAnalysisProvider) return services.docAnalysisProvider;
  const openaiKey = process.env.OPENAI_API_KEY;
  if (!openaiKey) {
    console.warn('[AI DOC] OPENAI_API_KEY not set; cannot analyse documents with OpenAI.');
    return null;
  }
  try {
    services.docAnalysisProvider = createProvider({
      provider: 'openai',
      apiKey: openaiKey,
      baseUrl: process.env.OPENAI_BASE_URL,
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    });
  } catch (error) {
    console.error('[AI DOC] Failed to initialise OpenAI provider', error);
    services.docAnalysisProvider = null;
  }
  return services.docAnalysisProvider;
}

/**
 * Get document analysis busy state
 * @returns {boolean} Whether document analysis is busy
 */
function isDocAnalysisBusy() {
  return docAnalysisState.busy;
}

/**
 * Set document analysis busy state
 * @param {boolean} busy - Busy state
 */
function setDocAnalysisBusy(busy) {
  docAnalysisState.busy = busy;
}

module.exports = {
  ensureDocAnalysisProvider,
  isDocAnalysisBusy,
  setDocAnalysisBusy,
};
