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
  }
  return services.transcriptStorage;
}

module.exports = { ensureTranscriptStorage };
