// src/services/transcriptStorage/repositories/SessionRepository.js

/**
 * Repository for managing session data
 */
class SessionRepository {
  constructor(db) {
    this.db = db;
  }

  /**
   * Create a new session
   * @param {string} sessionId - Unique session identifier
   * @returns {string} The session ID
   */
  createSession(sessionId) {
    const stmt = this.db.prepare(`
      INSERT OR IGNORE INTO sessions (id, startTime)
      VALUES (?, ?)
    `);
    stmt.run(sessionId, Date.now());
    console.log('[SessionRepository] Created session:', sessionId);
    return sessionId;
  }

  /**
   * End a session and update its statistics
   * @param {string} sessionId - Session identifier
   * @returns {Object} Session end stats
   */
  endSession(sessionId) {
    const endTime = Date.now();

    // Get session stats
    const stats = this.db.prepare(`
      SELECT
        COUNT(*) as segmentCount,
        SUM(LENGTH(text) - LENGTH(REPLACE(text, ' ', '')) + 1) as wordCount,
        MIN(startMs) as firstSegmentMs,
        MAX(endMs) as lastSegmentMs
      FROM segments
      WHERE sessionId = ?
    `).get(sessionId);

    const startTimeResult = this.db.prepare(`
      SELECT startTime FROM sessions WHERE id = ?
    `).get(sessionId);

    const duration = startTimeResult
      ? endTime - startTimeResult.startTime
      : null;

    // Update session
    this.db.prepare(`
      UPDATE sessions
      SET endTime = ?, duration = ?, segmentCount = ?, wordCount = ?
      WHERE id = ?
    `).run(endTime, duration, stats.segmentCount, stats.wordCount || 0, sessionId);

    console.log('[SessionRepository] Ended session:', sessionId, 'Duration:', duration, 'ms');
    return { endTime, duration, ...stats };
  }

  /**
   * Get a session by ID
   * @param {string} sessionId - Session identifier
   * @returns {Object|null} Session data or null
   */
  getSession(sessionId) {
    return this.db.prepare(`
      SELECT * FROM sessions WHERE id = ?
    `).get(sessionId);
  }

  /**
   * Get all sessions with optional limit
   * @param {number} limit - Maximum number of sessions to return
   * @returns {Array} List of sessions
   */
  getAllSessions(limit = 50) {
    return this.db.prepare(`
      SELECT * FROM sessions
      ORDER BY startTime DESC
      LIMIT ?
    `).all(limit);
  }

  /**
   * Delete a session
   * @param {string} sessionId - Session identifier
   */
  deleteSession(sessionId) {
    this.db.prepare('DELETE FROM segments WHERE sessionId = ?').run(sessionId);
    this.db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
    console.log('[SessionRepository] Deleted session:', sessionId);
  }

  /**
   * Get database statistics
   * @returns {Object} Statistics object
   */
  getStats() {
    const stats = this.db.prepare(`
      SELECT
        COUNT(DISTINCT sessionId) as totalSessions,
        COUNT(*) as totalSegments,
        SUM(LENGTH(text)) as totalChars
      FROM segments
    `).get();

    return stats;
  }
}

module.exports = SessionRepository;
