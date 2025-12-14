// src/services/transcriptStorage/repositories/ContextRepository.js
const { mapContextSegment } = require('../utils/dataMappers');

/**
 * Repository for managing class context (knowledge base) data
 */
class ContextRepository {
  constructor(db) {
    this.db = db;
  }

  /**
   * Get a context source by file hash
   * @param {string} classId - Class identifier
   * @param {string} fileHash - File hash
   * @returns {Object|null} Context source or null
   */
  getClassContextSourceByHash(classId, fileHash) {
    return this.db
      .prepare(`SELECT * FROM class_context_sources WHERE classId = ? AND fileHash = ?`)
      .get(classId, fileHash);
  }

  /**
   * Get all context sources for a class
   * @param {string} classId - Class identifier
   * @returns {Array} List of context sources
   */
  getClassContextSources(classId) {
    return this.db
      .prepare(
        `SELECT * FROM class_context_sources WHERE classId = ? ORDER BY uploadedAt DESC`
      )
      .all(classId);
  }

  /**
   * Create a new context source
   * @param {Object} sourceData - Source data
   * @returns {string} The source ID
   */
  createClassContextSource({ id, classId, fileName, fileHash, metadata }) {
    this.db
      .prepare(`
        INSERT OR REPLACE INTO class_context_sources
        (id, classId, fileName, fileHash, uploadedAt, metadata)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(
        id,
        classId,
        fileName,
        fileHash,
        Date.now(),
        metadata ? JSON.stringify(metadata) : null
      );
    return id;
  }

  /**
   * Delete a context source and its segments
   * @param {string} sourceId - Source identifier
   */
  deleteClassContextSource(sourceId) {
    const deleteSegments = this.db.prepare(
      `DELETE FROM class_context_segments WHERE sourceId = ?`
    );
    const deleteSource = this.db.prepare(
      `DELETE FROM class_context_sources WHERE id = ?`
    );
    const transaction = this.db.transaction((id) => {
      deleteSegments.run(id);
      deleteSource.run(id);
    });
    transaction(sourceId);
  }

  /**
   * Save context segments in a transaction
   * @param {string} sourceId - Source identifier
   * @param {string} classId - Class identifier
   * @param {Array} segments - Array of segment objects
   */
  saveClassContextSegments(sourceId, classId, segments) {
    const insert = this.db.prepare(`
      INSERT OR REPLACE INTO class_context_segments
      (id, sourceId, classId, orderIndex, text, embedding, metadata)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const insertMany = this.db.transaction((items) => {
      for (const seg of items) {
        insert.run(
          seg.id,
          sourceId,
          classId,
          seg.orderIndex,
          seg.text,
          seg.embedding ? JSON.stringify(Array.from(seg.embedding)) : null,
          seg.metadata ? JSON.stringify(seg.metadata) : null
        );
      }
    });

    insertMany(segments);
  }

  /**
   * Get primer context segments for a class
   * @param {string} classId - Class identifier
   * @param {number} limit - Maximum number of segments
   * @returns {Array} List of context segments
   */
  getClassContextPrimer(classId, limit = 5) {
    const rows = this.db
      .prepare(
        `SELECT id, text, orderIndex, sourceId, metadata, classId FROM class_context_segments
         WHERE classId = ?
         ORDER BY orderIndex ASC
         LIMIT ?`
      )
      .all(classId, limit);

    return rows.map((row) => mapContextSegment(row));
  }

  /**
   * Get all context segments with embeddings for a class
   * @param {string} classId - Class identifier
   * @returns {Array} List of segments with embeddings
   */
  getClassContextSegmentsWithEmbeddings(classId) {
    return this.db
      .prepare(
        `SELECT id, sourceId, classId, orderIndex, text, metadata, embedding
         FROM class_context_segments
         WHERE classId = ? AND embedding IS NOT NULL`
      )
      .all(classId);
  }

  /**
   * Get all context segments for a specific source
   * @param {string} sourceId - Source identifier
   * @returns {Array} List of segments ordered by index
   */
  getSegmentsBySource(sourceId) {
    return this.db
      .prepare(
        `SELECT id, sourceId, classId, orderIndex, text, metadata
         FROM class_context_segments
         WHERE sourceId = ?
         ORDER BY orderIndex ASC`
      )
      .all(sourceId);
  }
}

module.exports = ContextRepository;
