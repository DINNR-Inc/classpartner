// src/main/utils/aiPersistence.js
// AI analysis persistence utilities

const { services, session } = require('../core/state');
const { sendToAll } = require('./messaging');
const { formatActionItemPayload } = require('./formatting');
const { ensureTranscriptStorage } = require('../services/storageService');

/**
 * Persist AI analysis results to database
 * @param {Object} payload - AI analysis payload with summary, keywords, actions
 */
function persistAiAnalysis(payload) {
  try {
    if (!payload || !session.currentSessionMeta?.recordId) return;
    ensureTranscriptStorage();
    const recordId = session.currentSessionMeta.recordId;
    const existing =
      services.transcriptStorage.getTranscriptionRecord(recordId) || {
        id: recordId,
        sessionId: session.currentSessionId,
        classId: session.currentSessionMeta.classId,
        title: recordId,
        createdAt: Date.now(),
        status: 'in-progress',
      };

    const summary =
      typeof payload.summary === 'string' && payload.summary.trim().length
        ? payload.summary.trim()
        : existing.summary ?? null;

    let keyPoints = existing.keyPoints ?? null;
    if (Array.isArray(payload.keywords)) {
      keyPoints = payload.keywords.map((kw) => String(kw).trim()).filter(Boolean);
    }

    let actionItems = existing.actionItems ?? null;
    if (Array.isArray(payload.actions)) {
      const formatted = payload.actions
        .map((item) => formatActionItemPayload(item))
        .filter((text) => text && text.length);
      actionItems = formatted;
    }

    const updatePayload = {
      ...existing,
      summary,
      keyPoints,
      actionItems,
    };

    services.transcriptStorage.upsertTranscriptionRecord(updatePayload);
    sendToAll('transcription-record:update', {
      id: updatePayload.id,
      summary: updatePayload.summary,
      keyPoints: updatePayload.keyPoints,
      actionItems: updatePayload.actionItems,
    });
  } catch (error) {
    console.error('[AI ANALYSIS] Failed to persist transcription analysis:', error);
  }
}

module.exports = { persistAiAnalysis };
