// src/services/transcriptStorage/repositories/SegmentRepository.js
const { mapSegment } = require('../utils/dataMappers');

/**
 * Repository for managing segment data
 */
class SegmentRepository {
  constructor(db) {
    this.db = db;
  }

  /**
   * Save a single segment
   * @param {Object} segment - Segment data
   * @param {Float32Array|null} embedding - Optional embedding vector
   */
  saveSegment(segment, embedding = null) {
    const embeddingJson = embedding
      ? JSON.stringify(Array.from(embedding))
      : null;

    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO segments
      (id, sessionId, text, startMs, endMs, timestamp, confidence, embedding)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      segment.id,
      segment.sessionId,
      segment.text,
      segment.startMs || null,
      segment.endMs || null,
      segment.timestamp || Date.now(),
      segment.confidence || null,
      embeddingJson
    );
  }

  /**
   * Update the text of multiple segments (for spell-checked corrections)
   * @param {Array<string>} segmentIds - Array of segment IDs to update
   * @param {string} text - The corrected/cleaned text
   */
  updateSegmentText(segmentIds, text) {
    if (!Array.isArray(segmentIds) || segmentIds.length === 0) {
      throw new Error('segmentIds must be a non-empty array');
    }
    if (typeof text !== 'string') {
      throw new Error('text must be a string');
    }

    const placeholders = segmentIds.map(() => '?').join(',');
    const stmt = this.db.prepare(`
      UPDATE segments
      SET text = ?
      WHERE id IN (${placeholders})
    `);

    stmt.run(text, ...segmentIds);
  }

  /**
   * Save multiple segments in a transaction
   * @param {Array} segments - Array of segment objects
   * @param {Array} embeddings - Array of embedding vectors
   */
  saveSegments(segments, embeddings = []) {
    const insert = this.db.prepare(`
      INSERT OR REPLACE INTO segments
      (id, sessionId, text, startMs, endMs, timestamp, confidence, embedding)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertMany = this.db.transaction((items) => {
      for (let i = 0; i < items.length; i++) {
        const seg = items[i];
        const emb = embeddings[i]
          ? JSON.stringify(Array.from(embeddings[i]))
          : null;

        insert.run(
          seg.id,
          seg.sessionId,
          seg.text,
          seg.startMs || null,
          seg.endMs || null,
          seg.timestamp || Date.now(),
          seg.confidence || null,
          emb
        );
      }
    });

    insertMany(segments);
  }

  /**
   * Get all segments for a session
   * @param {string} sessionId - Session identifier
   * @param {number|null} limit - Optional limit
   * @returns {Array} List of segments
   */
  getSegmentsBySession(sessionId, limit = null) {
    const query = limit
      ? `SELECT * FROM segments WHERE sessionId = ? ORDER BY timestamp ASC LIMIT ?`
      : `SELECT * FROM segments WHERE sessionId = ? ORDER BY timestamp ASC`;

    const stmt = this.db.prepare(query);
    return limit ? stmt.all(sessionId, limit) : stmt.all(sessionId);
  }

  /**
   * Get segments within a time window
   * @param {string} sessionId - Session identifier
   * @param {Object} options - Window options
   * @returns {Array} List of segments
   */
  getSegmentsWindow(sessionId, options = {}) {
    if (!sessionId) return [];
    const windowMs = typeof options.windowMs === 'number' ? options.windowMs : 8 * 60 * 1000;
    const cutoffMs = typeof options.cutoffMs === 'number' ? options.cutoffMs : Date.now();
    const limit = typeof options.limit === 'number' ? options.limit : 400;
    const includePrereq = typeof options.includePrereq === 'number' ? options.includePrereq : 2;

    const coalesceField = 'COALESCE(startMs, timestamp)';
    const lowerBound = cutoffMs - Math.max(windowMs, 60_000); // enforce 1 min floor

    const baseQuery = `
      SELECT *, ${coalesceField} as segmentTime
      FROM segments
      WHERE sessionId = ?
        AND ${coalesceField} <= ?
        AND ${coalesceField} >= ?
      ORDER BY segmentTime ASC
      LIMIT ?
    `;
    const rows = this.db.prepare(baseQuery).all(sessionId, cutoffMs, lowerBound, limit);

    if (!rows.length && includePrereq <= 0) {
      return rows.map((row) => mapSegment(row));
    }

    if (rows.length === 0 && includePrereq > 0) {
      const prereqQuery = `
        SELECT *, ${coalesceField} as segmentTime
        FROM segments
        WHERE sessionId = ?
          AND ${coalesceField} <= ?
        ORDER BY segmentTime DESC
        LIMIT ?
      `;
      const prereqRows = this.db.prepare(prereqQuery).all(sessionId, cutoffMs, includePrereq);
      return prereqRows.reverse().map((row) => mapSegment(row));
    }

    if (rows.length && includePrereq > 0) {
      const earliest = rows[0].segmentTime;
      const prereqQuery = `
        SELECT *, ${coalesceField} as segmentTime
        FROM segments
        WHERE sessionId = ?
          AND ${coalesceField} < ?
        ORDER BY segmentTime DESC
        LIMIT ?
      `;
      const prereqRows = this.db.prepare(prereqQuery).all(sessionId, earliest, includePrereq);
      rows.unshift(...prereqRows.reverse());
    }

    return rows.map((row) => mapSegment(row));
  }

  /**
   * Get full transcript as text
   * @param {string} sessionId - Session identifier
   * @param {boolean} includeTimestamps - Whether to include timestamps
   * @param {Function} formatTime - Time formatting function
   * @returns {string} Full transcript text
   */
  getFullTranscript(sessionId, includeTimestamps = true, formatTime = null) {
    const segments = this.getSegmentsBySession(sessionId);

    if (!includeTimestamps) {
      return segments.map(s => s.text).join(' ');
    }

    // Format with timestamps
    return segments.map(seg => {
      const startTime = seg.startMs && formatTime ? formatTime(seg.startMs) : '--:--';
      const endTime = seg.endMs && formatTime ? formatTime(seg.endMs) : '--:--';
      return `[${startTime} - ${endTime}] ${seg.text}`;
    }).join('\n');
  }
}

module.exports = SegmentRepository;
