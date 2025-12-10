// src/main/services/deepgramService.js
// Deepgram transcription service initialization and event handlers

const DeepgramService = require('../../services/deepgram');
const { services } = require('../core/state');
const { sendToAll } = require('../utils/messaging');
const { cryptoRandomId } = require('../utils/idGenerators');

/**
 * Initialize Deepgram service if not already initialized
 * @param {string} apiKey - Deepgram API key
 * @returns {DeepgramService} Deepgram service instance
 */
function initializeDeepgramService(apiKey) {
  if (!services.deepgram) {
    services.deepgram = new DeepgramService(apiKey);
  }
  return services.deepgram;
}

/**
 * Setup Deepgram event handlers
 * @param {Function} onTranscription - Callback for transcription data (for AI pipeline)
 */
function setupDeepgramEventHandlers(onTranscription) {
  if (!services.deepgram) return;

  services.deepgram.on('transcription', (data) => {
    sendToAll('transcription-data', data);
    try {
      const isFinal =
        data?.is_final === true ||
        data?.type === 'final' ||
        (data?.channel?.alternatives?.[0]?.transcript && data?.speech_final === true);

      const text =
        data?.text ||
        data?.channel?.alternatives?.[0]?.transcript ||
        data?.transcript ||
        '';

      if (isFinal && text.trim() && onTranscription) {
        onTranscription({
          id: data?.id || cryptoRandomId(),
          text: text.trim(),
          startMs: data?.startMs ?? null,
          endMs: data?.endMs ?? Date.now(),
        });
      }
    } catch (e) {
      sendToAll('ai:error', { message: `AI enqueue error: ${String(e?.message ?? e)}` });
    }
  });

  services.deepgram.on('status', (status) => sendToAll('transcription-status', status));
  services.deepgram.on('error', (err) =>
    sendToAll('transcription-error', { message: err.message, type: 'deepgram-error' })
  );
  services.deepgram.on('connected', () => sendToAll('transcription-connected'));
  services.deepgram.on('disconnected', () => {
    sendToAll('transcription-disconnected');
    if (services.aiPipeline) {
      services.aiPipeline.flush();
    }
  });
  services.deepgram.on('quality-change', (q) => sendToAll('connection-quality-change', q));
}

module.exports = {
  initializeDeepgramService,
  setupDeepgramEventHandlers,
};
