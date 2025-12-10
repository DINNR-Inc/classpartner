// src/services/transcriptStorage/core/TranscriptDatabase.js
const Database = require('better-sqlite3');
const path = require('path');
const { app } = require('electron');

/**
 * Core database class responsible for initialization and schema management
 */
class TranscriptDatabase {
  constructor(dbPath = null) {
    // Use app data directory if no path specified
    const defaultPath = app
      ? path.join(app.getPath('userData'), 'transcripts.db')
      : path.join(__dirname, '../../../transcripts.db');

    this.dbPath = dbPath || defaultPath;
    this.db = new Database(this.dbPath);
    this.initDatabase();

    console.log('[TranscriptDatabase] Initialized at:', this.dbPath);
  }

  /**
   * Initialize all database tables and indexes
   */
  initDatabase() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        startTime INTEGER NOT NULL,
        endTime INTEGER,
        duration INTEGER,
        segmentCount INTEGER DEFAULT 0,
        wordCount INTEGER DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS segments (
        id TEXT PRIMARY KEY,
        sessionId TEXT NOT NULL,
        text TEXT NOT NULL,
        startMs INTEGER,
        endMs INTEGER,
        timestamp INTEGER NOT NULL,
        confidence REAL,
        embedding TEXT,
        FOREIGN KEY(sessionId) REFERENCES sessions(id)
      );

      CREATE INDEX IF NOT EXISTS idx_segments_session
        ON segments(sessionId);
      CREATE INDEX IF NOT EXISTS idx_segments_timestamp
        ON segments(timestamp);
      CREATE INDEX IF NOT EXISTS idx_sessions_startTime
        ON sessions(startTime DESC);

      CREATE TABLE IF NOT EXISTS classes (
        id TEXT PRIMARY KEY,
        code TEXT,
        name TEXT NOT NULL,
        colour TEXT,
        semester TEXT,
        metadata TEXT,
        createdAt INTEGER NOT NULL,
        updatedAt INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS transcription_records (
        id TEXT PRIMARY KEY,
        sessionId TEXT,
        classId TEXT,
        title TEXT NOT NULL,
        createdAt INTEGER NOT NULL,
        durationMinutes INTEGER DEFAULT 0,
        wordCount INTEGER DEFAULT 0,
        status TEXT DEFAULT 'draft',
        summary TEXT,
        keyPoints TEXT,
        actionItems TEXT,
        content TEXT,
        tags TEXT,
        flagged INTEGER DEFAULT 0,
        FOREIGN KEY(sessionId) REFERENCES sessions(id),
        FOREIGN KEY(classId) REFERENCES classes(id)
      );

      CREATE INDEX IF NOT EXISTS idx_transcription_records_class
        ON transcription_records(classId);
      CREATE INDEX IF NOT EXISTS idx_transcription_records_createdAt
        ON transcription_records(createdAt DESC);

      CREATE TABLE IF NOT EXISTS class_context_sources (
        id TEXT PRIMARY KEY,
        classId TEXT NOT NULL,
        fileName TEXT NOT NULL,
        fileHash TEXT NOT NULL,
        uploadedAt INTEGER NOT NULL,
        metadata TEXT,
        UNIQUE(classId, fileHash)
      );

      CREATE TABLE IF NOT EXISTS class_context_segments (
        id TEXT PRIMARY KEY,
        sourceId TEXT NOT NULL,
        classId TEXT NOT NULL,
        orderIndex INTEGER NOT NULL,
        text TEXT NOT NULL,
        embedding TEXT,
        metadata TEXT,
        FOREIGN KEY(sourceId) REFERENCES class_context_sources(id)
      );

      CREATE INDEX IF NOT EXISTS idx_context_segments_class
        ON class_context_segments(classId, orderIndex);
      CREATE INDEX IF NOT EXISTS idx_context_segments_source
        ON class_context_segments(sourceId, orderIndex);

      CREATE TABLE IF NOT EXISTS qa_interactions (
        id TEXT PRIMARY KEY,
        sessionId TEXT NOT NULL,
        recordId TEXT,
        timestamp INTEGER NOT NULL,
        question TEXT NOT NULL,
        answer TEXT NOT NULL,
        context TEXT,
        markerMs INTEGER,
        metadata TEXT,
        FOREIGN KEY(sessionId) REFERENCES sessions(id),
        FOREIGN KEY(recordId) REFERENCES transcription_records(id)
      );

      CREATE INDEX IF NOT EXISTS idx_qa_session
        ON qa_interactions(sessionId, timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_qa_record
        ON qa_interactions(recordId, timestamp DESC);
    `);
  }

  /**
   * Get the underlying database instance
   */
  getDb() {
    return this.db;
  }

  /**
   * Get database file size in bytes
   */
  getDbSize() {
    const fs = require('fs');
    try {
      const stats = fs.statSync(this.dbPath);
      return stats.size;
    } catch (e) {
      return 0;
    }
  }

  /**
   * Close the database connection
   */
  close() {
    this.db.close();
    console.log('[TranscriptDatabase] Database closed');
  }
}

module.exports = TranscriptDatabase;
