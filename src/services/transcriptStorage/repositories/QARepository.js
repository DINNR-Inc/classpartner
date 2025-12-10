// src/services/transcriptStorage/repositories/QARepository.js
const { mapQAInteraction } = require('../utils/dataMappers');

/**
 * Repository for managing Q&A interactions
 */
class QARepository {
  constructor(db) {
    this.db = db;
  }

  /**
   * Save a Q&A interaction
   * @param {Object} interaction - Q&A interaction data
   * @returns {Object} The saved interaction
   */
  saveQAInteraction(interaction) {
    const payload = {
      id: interaction.id || `qa_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      sessionId: interaction.sessionId,
      recordId: interaction.recordId || null,
      timestamp: interaction.timestamp || Date.now(),
      question: interaction.question,
      answer: interaction.answer,
      context: interaction.context || null,
      markerMs: interaction.markerMs || null,
      metadata: interaction.metadata ? JSON.stringify(interaction.metadata) : null,
    };

    this.db
      .prepare(
        `INSERT INTO qa_interactions
         (id, sessionId, recordId, timestamp, question, answer, context, markerMs, metadata)
         VALUES (@id, @sessionId, @recordId, @timestamp, @question, @answer, @context, @markerMs, @metadata)`
      )
      .run(payload);

    return payload;
  }

  /**
   * Get Q&A interactions by session
   * @param {string} sessionId - Session identifier
   * @returns {Array} List of Q&A interactions
   */
  getQAInteractionsBySession(sessionId) {
    const rows = this.db
      .prepare(`SELECT * FROM qa_interactions WHERE sessionId = ? ORDER BY timestamp ASC`)
      .all(sessionId);
    return rows.map((row) => mapQAInteraction(row));
  }

  /**
   * Get Q&A interactions by record
   * @param {string} recordId - Record identifier
   * @returns {Array} List of Q&A interactions
   */
  getQAInteractionsByRecord(recordId) {
    const rows = this.db
      .prepare(`SELECT * FROM qa_interactions WHERE recordId = ? ORDER BY timestamp ASC`)
      .all(recordId);
    return rows.map((row) => mapQAInteraction(row));
  }
}

module.exports = QARepository;
