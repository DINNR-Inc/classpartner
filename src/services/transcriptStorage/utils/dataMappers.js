// src/services/transcriptStorage/utils/dataMappers.js

/**
 * Data mapping utilities for transforming database rows to domain objects
 */

/**
 * Map a class database row to a class object
 * @param {Object} row - Database row
 * @returns {Object} Mapped class object
 */
function mapClass(row) {
  const metadata =
    row.metadata && typeof row.metadata === 'string' ? JSON.parse(row.metadata) : undefined;
  return {
    id: row.id,
    code: row.code || undefined,
    name: row.name,
    colour: row.colour || undefined,
    semester: row.semester || undefined,
    metadata,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    archived: metadata?.archived ? Boolean(metadata.archived) : false,
  };
}

/**
 * Map a transcription record database row to a transcription record object
 * @param {Object} row - Database row
 * @returns {Object} Mapped transcription record object
 */
function mapTranscriptionRecord(row) {
  return {
    id: row.id,
    sessionId: row.sessionId || undefined,
    classId: row.classId || undefined,
    title: row.title,
    createdAt: typeof row.createdAt === 'number' ? new Date(row.createdAt).toISOString() : row.createdAt,
    durationMinutes: row.durationMinutes ?? 0,
    wordCount: row.wordCount ?? 0,
    status: row.status,
    summary: row.summary || undefined,
    keyPoints: row.keyPoints ? JSON.parse(row.keyPoints) : undefined,
    actionItems: row.actionItems ? JSON.parse(row.actionItems) : undefined,
    content: row.content || undefined,
    tags: row.tags ? JSON.parse(row.tags) : undefined,
    flagged: Boolean(row.flagged),
    fullText: row.content || undefined,
  };
}

/**
 * Map a segment database row to a segment object
 * @param {Object} row - Database row
 * @returns {Object|null} Mapped segment object or null
 */
function mapSegment(row) {
  if (!row) return null;
  const startMs = typeof row.startMs === 'number' ? row.startMs : null;
  const endMs = typeof row.endMs === 'number' ? row.endMs : null;
  const ts = typeof row.timestamp === 'number' ? row.timestamp : null;
  return {
    id: row.id,
    sessionId: row.sessionId,
    text: row.text,
    startMs,
    endMs,
    timestamp: ts,
    confidence: row.confidence ?? null,
    absoluteMs:
      typeof row.segmentTime === 'number'
        ? row.segmentTime
        : startMs ?? ts,
  };
}

/**
 * Map a Q&A interaction database row to a Q&A interaction object
 * @param {Object} row - Database row
 * @returns {Object} Mapped Q&A interaction object
 */
function mapQAInteraction(row) {
  return {
    id: row.id,
    sessionId: row.sessionId,
    recordId: row.recordId || undefined,
    timestamp: row.timestamp,
    question: row.question,
    answer: row.answer,
    context: row.context || undefined,
    markerMs: row.markerMs || undefined,
    metadata: row.metadata ? JSON.parse(row.metadata) : undefined,
  };
}

/**
 * Map a context segment database row to a context segment object
 * @param {Object} row - Database row
 * @returns {Object} Mapped context segment object
 */
function mapContextSegment(row) {
  return {
    id: row.id,
    text: row.text,
    orderIndex: row.orderIndex,
    sourceId: row.sourceId,
    metadata: row.metadata ? JSON.parse(row.metadata) : null,
    classId: row.classId,
  };
}

module.exports = {
  mapClass,
  mapTranscriptionRecord,
  mapSegment,
  mapQAInteraction,
  mapContextSegment,
};
