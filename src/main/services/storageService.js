// src/main/services/storageService.js
// Transcript storage service initialization

const TranscriptStorage = require('../../services/transcriptStorage');
const { services } = require('../core/state');

/**
 * Ensure transcript storage is initialized
 * @returns {TranscriptStorage} Storage instance
 */
function ensureTranscriptStorage() {
  if (!services.transcriptStorage) {
    services.transcriptStorage = new TranscriptStorage();
    // Backfill content for existing records on first initialization
    try {
      services.transcriptStorage.backfillTranscriptionContent();
    } catch (error) {
      console.error('[TranscriptStorage] Failed to backfill content:', error);
    }
    // Backfill session metrics (duration, word count) for existing records
    try {
      services.transcriptStorage.backfillSessionMetrics();
    } catch (error) {
      console.error('[TranscriptStorage] Failed to backfill session metrics:', error);
    }
  }
  return services.transcriptStorage;
}

module.exports = { ensureTranscriptStorage };
