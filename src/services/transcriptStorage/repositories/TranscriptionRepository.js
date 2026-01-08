// src/services/transcriptStorage/repositories/TranscriptionRepository.js
const { mapTranscriptionRecord } = require('../utils/dataMappers');

/**
 * Repository for managing transcription records
 */
class TranscriptionRepository {
  constructor(db, segmentRepository) {
    this.db = db;
    this.segmentRepository = segmentRepository;
  }

  /**
   * Create or update a transcription record
   * @param {Object} record - Transcription record data
   * @returns {Object} The created/updated record
   */
  upsertTranscriptionRecord(record) {
    // Auto-populate content from segments if missing but sessionId exists
    let content = record.content || record.fullText || null;
    if (!content && record.sessionId) {
      try {
        const segments = this.segmentRepository.getSegmentsBySession(record.sessionId);
        if (segments && segments.length > 0) {
          content = segments.map(s => s.text).join(' ');
        }
      } catch (error) {
        console.warn('[TranscriptionRepository] Failed to auto-populate content from segments:', error);
      }
    }

    const payload = {
      id: record.id,
      sessionId: record.sessionId || null,
      classId: record.classId || null,
      title: record.title,
      createdAt: record.createdAt || Date.now(),
      durationMinutes: record.durationMinutes ?? 0,
      wordCount: record.wordCount ?? 0,
      status: record.status || "draft",
      summary: record.summary || null,
      keyPoints: record.keyPoints ? JSON.stringify(record.keyPoints) : null,
      actionItems: record.actionItems ? JSON.stringify(record.actionItems) : null,
      content: content,
      tags: record.tags ? JSON.stringify(record.tags) : null,
      flagged: record.flagged ? 1 : 0,
    };

    this.db
      .prepare(
        `INSERT INTO transcription_records
         (id, sessionId, classId, title, createdAt, durationMinutes, wordCount, status,
          summary, keyPoints, actionItems, content, tags, flagged)
         VALUES (@id, @sessionId, @classId, @title, @createdAt, @durationMinutes, @wordCount, @status,
          @summary, @keyPoints, @actionItems, @content, @tags, @flagged)
         ON CONFLICT(id) DO UPDATE SET
          sessionId=excluded.sessionId,
          classId=excluded.classId,
          title=excluded.title,
          durationMinutes=excluded.durationMinutes,
          wordCount=excluded.wordCount,
          status=excluded.status,
          summary=excluded.summary,
          keyPoints=excluded.keyPoints,
          actionItems=excluded.actionItems,
          content=excluded.content,
          tags=excluded.tags,
          flagged=excluded.flagged`
      )
      .run(payload);

    return this.getTranscriptionRecord(payload.id);
  }

  /**
   * Get a transcription record by ID
   * @param {string} id - Record identifier
   * @returns {Object|null} Record data or null
   */
  getTranscriptionRecord(id) {
    const row = this.db.prepare(`SELECT * FROM transcription_records WHERE id = ?`).get(id);
    return row ? mapTranscriptionRecord(row) : null;
  }

  /**
   * List transcription records with optional filtering
   * @param {Object} options - Query options
   * @returns {Array} List of transcription records
   */
  listTranscriptionRecords({ classId = null, limit = 100 } = {}) {
    const stmt = classId
      ? this.db.prepare(
          `SELECT * FROM transcription_records WHERE classId = ?
           ORDER BY createdAt DESC LIMIT ?`
        )
      : this.db.prepare(
          `SELECT * FROM transcription_records
           ORDER BY createdAt DESC LIMIT ?`
        );
    const rows = classId ? stmt.all(classId, limit) : stmt.all(limit);
    return rows.map((row) => mapTranscriptionRecord(row));
  }

  /**
   * Delete a transcription record and related data
   * @param {string} id - Record identifier
   */
  deleteTranscriptionRecord(id) {
    const trx = this.db.transaction((recordId) => {
      // First delete qa_interactions that reference this transcription
      this.db.prepare(`DELETE FROM qa_interactions WHERE recordId = ?`).run(recordId);
      // Then delete the transcription record itself
      this.db.prepare(`DELETE FROM transcription_records WHERE id = ?`).run(recordId);
    });
    trx(id);
    console.log('[TranscriptionRepository] Deleted transcription record and related QA interactions:', id);
  }

  /**
   * Backfill content for existing records that have sessionId but no content
   * @returns {number} Number of records updated
   */
  backfillTranscriptionContent() {
    // First, try to link records without sessionId to sessions
    this.linkOrphanedRecords();

    // Then backfill content
    const records = this.db.prepare(
      `SELECT id, sessionId FROM transcription_records
       WHERE sessionId IS NOT NULL AND (content IS NULL OR content = '')`
    ).all();

    let updated = 0;
    for (const row of records) {
      try {
        const segments = this.segmentRepository.getSegmentsBySession(row.sessionId);
        if (segments && segments.length > 0) {
          const content = segments.map(s => s.text).join(' ');
          this.db.prepare(
            `UPDATE transcription_records SET content = ? WHERE id = ?`
          ).run(content, row.id);
          updated++;
        }
      } catch (error) {
        console.warn(`[TranscriptionRepository] Failed to backfill content for record ${row.id}:`, error);
      }
    }

    console.log(`[TranscriptionRepository] Backfilled content for ${updated} transcription records`);
    return updated;
  }

  /**
   * Link records without sessionId to appropriate sessions based on timing
   * @returns {number} Number of records linked
   */
  linkOrphanedRecords() {
    const orphanedRecords = this.db.prepare(
      `SELECT id, createdAt, title FROM transcription_records
       WHERE sessionId IS NULL OR sessionId = ''`
    ).all();

    let linked = 0;
    for (const record of orphanedRecords) {
      try {
        // Find a session around the same time (within 10 minutes)
        const recordTime = typeof record.createdAt === 'number' ? record.createdAt : new Date(record.createdAt).getTime();
        const sessions = this.db.prepare(
          `SELECT id, startTime FROM sessions
           WHERE startTime BETWEEN ? AND ?
           ORDER BY startTime DESC LIMIT 1`
        ).all(recordTime - 600000, recordTime + 600000); // 10 minutes before/after

        if (sessions.length > 0) {
          const session = sessions[0];
          this.db.prepare(
            `UPDATE transcription_records SET sessionId = ? WHERE id = ?`
          ).run(session.id, record.id);
          console.log(`[TranscriptionRepository] Linked record ${record.id} to session ${session.id}`);
          linked++;
        }
      } catch (error) {
        console.warn(`[TranscriptionRepository] Failed to link record ${record.id}:`, error);
      }
    }

    console.log(`[TranscriptionRepository] Linked ${linked} orphaned records to sessions`);
    return linked;
  }

  /**
   * Backfill duration and word count metrics from sessions table
   * @returns {number} Number of records updated
   */
  backfillSessionMetrics() {
    // Get all transcription records that have a sessionId
    const records = this.db.prepare(
      `SELECT id, sessionId FROM transcription_records
       WHERE sessionId IS NOT NULL`
    ).all();

    let updated = 0;
    for (const record of records) {
      try {
        // Get session stats from the sessions table
        const session = this.db.prepare(
          `SELECT duration, wordCount, segmentCount FROM sessions WHERE id = ?`
        ).get(record.sessionId);

        if (session && session.duration) {
          // Convert duration from milliseconds to minutes
          const durationMinutes = Math.round(session.duration / 60000);
          const wordCount = session.wordCount || 0;

          // Update the transcription record
          this.db.prepare(
            `UPDATE transcription_records
             SET durationMinutes = ?, wordCount = ?
             WHERE id = ?`
          ).run(durationMinutes, wordCount, record.id);

          console.log(`[TranscriptionRepository] Updated record ${record.id} with duration=${durationMinutes}min, words=${wordCount}`);
          updated++;
        }
      } catch (error) {
        console.warn(`[TranscriptionRepository] Failed to backfill metrics for record ${record.id}:`, error);
      }
    }

    console.log(`[TranscriptionRepository] Backfilled session metrics for ${updated} transcription records`);
    return updated;
  }
}

module.exports = TranscriptionRepository;
