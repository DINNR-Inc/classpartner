// src/services/transcriptStorage/repositories/ClassRepository.js
const { mapClass } = require('../utils/dataMappers');

/**
 * Repository for managing class data
 */
class ClassRepository {
  constructor(db) {
    this.db = db;
  }

  /**
   * Create or update a class
   * @param {Object} classData - Class data
   * @returns {Object} The created/updated class
   */
  upsertClass(classData) {
    const now = Date.now();
    const payload = {
      id: classData.id,
      code: classData.code || null,
      name: classData.name,
      colour: classData.colour || null,
      semester: classData.semester || null,
      metadata: classData.metadata ? JSON.stringify(classData.metadata) : null,
      createdAt: classData.createdAt || now,
      updatedAt: now,
    };

    this.db
      .prepare(
        `INSERT INTO classes (id, code, name, colour, semester, metadata, createdAt, updatedAt)
         VALUES (@id, @code, @name, @colour, @semester, @metadata, @createdAt, @updatedAt)
         ON CONFLICT(id) DO UPDATE SET
           code=excluded.code,
           name=excluded.name,
           colour=excluded.colour,
           semester=excluded.semester,
           metadata=excluded.metadata,
           updatedAt=excluded.updatedAt`
      )
      .run(payload);

    return this.getClass(payload.id);
  }

  /**
   * Get a class by ID
   * @param {string} classId - Class identifier
   * @returns {Object|null} Class data or null
   */
  getClass(classId) {
    const row = this.db.prepare(`SELECT * FROM classes WHERE id = ?`).get(classId);
    return row ? mapClass(row) : null;
  }

  /**
   * List all classes
   * @returns {Array} List of classes
   */
  listClasses() {
    return this.db
      .prepare(`SELECT * FROM classes ORDER BY name COLLATE NOCASE ASC`)
      .all()
      .map((row) => mapClass(row));
  }

  /**
   * Delete a class and all related data
   * @param {string} classId - Class identifier
   */
  deleteClass(classId) {
    const trx = this.db.transaction((id) => {
      // First, delete qa_interactions that reference transcription_records in this class
      this.db.prepare(`
        DELETE FROM qa_interactions
        WHERE recordId IN (SELECT id FROM transcription_records WHERE classId = ?)
      `).run(id);

      // Delete transcription_records for this class
      this.db.prepare(`DELETE FROM transcription_records WHERE classId = ?`).run(id);

      // Delete class context segments
      this.db.prepare(`DELETE FROM class_context_segments WHERE classId = ?`).run(id);

      // Delete class context sources
      this.db.prepare(`DELETE FROM class_context_sources WHERE classId = ?`).run(id);

      // Finally delete the class itself
      this.db.prepare(`DELETE FROM classes WHERE id = ?`).run(id);
    });
    trx(classId);
    console.log('[ClassRepository] Deleted class and all related data:', classId);
  }

  /**
   * Archive or unarchive a class
   * @param {string} classId - Class identifier
   * @param {boolean} archived - Archive status
   * @returns {Object} Updated class
   */
  archiveClass(classId, archived = true) {
    const existing = this.db.prepare(`SELECT metadata FROM classes WHERE id = ?`).get(classId);
    if (!existing) throw new Error('Class not found');

    const metadata =
      existing.metadata && typeof existing.metadata === 'string'
        ? JSON.parse(existing.metadata)
        : {};
    metadata.archived = archived ? 1 : 0;

    this.db
      .prepare(`UPDATE classes SET metadata = ?, updatedAt = ? WHERE id = ?`)
      .run(JSON.stringify(metadata), Date.now(), classId);

    return this.getClass(classId);
  }

  /**
   * Update class settings with safe metadata merging
   * @param {string} classId - Class identifier
   * @param {Object} settings - Settings to update
   * @param {string} [settings.name] - Class name
   * @param {string} [settings.code] - Class code
   * @param {string} [settings.defaultLanguage] - Default language
   * @param {boolean} [settings.speakerDiarisation] - Speaker diarisation enabled
   * @param {string} [settings.autoNamingPattern] - Auto naming pattern
   * @returns {Object} Updated class
   */
  updateClassSettings(classId, settings) {
    const existing = this.db.prepare(`SELECT * FROM classes WHERE id = ?`).get(classId);
    if (!existing) throw new Error('Class not found');

    // Parse existing metadata
    const metadata =
      existing.metadata && typeof existing.metadata === 'string'
        ? JSON.parse(existing.metadata)
        : {};

    // Merge metadata fields (preserve existing flags like archived)
    if (settings.defaultLanguage !== undefined) {
      metadata.defaultLanguage = settings.defaultLanguage;
    }
    if (settings.speakerDiarisation !== undefined) {
      metadata.speakerDiarisation = settings.speakerDiarisation ? 1 : 0;
    }
    if (settings.autoNamingPattern !== undefined) {
      metadata.autoNamingPattern = settings.autoNamingPattern;
    }

    // Build update query for column fields and metadata
    const updates = [];
    const params = {};

    if (settings.name !== undefined) {
      updates.push('name = @name');
      params.name = settings.name;
    }
    if (settings.code !== undefined) {
      updates.push('code = @code');
      params.code = settings.code;
    }

    // Always update metadata and updatedAt
    updates.push('metadata = @metadata');
    updates.push('updatedAt = @updatedAt');
    params.metadata = JSON.stringify(metadata);
    params.updatedAt = Date.now();
    params.id = classId;

    this.db
      .prepare(`UPDATE classes SET ${updates.join(', ')} WHERE id = @id`)
      .run(params);

    return this.getClass(classId);
  }
}

module.exports = ClassRepository;
