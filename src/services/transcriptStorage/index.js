// src/services/transcriptStorage/index.js
const TranscriptDatabase = require('./core/TranscriptDatabase');
const SessionRepository = require('./repositories/SessionRepository');
const SegmentRepository = require('./repositories/SegmentRepository');
const ClassRepository = require('./repositories/ClassRepository');
const TranscriptionRepository = require('./repositories/TranscriptionRepository');
const QARepository = require('./repositories/QARepository');
const ContextRepository = require('./repositories/ContextRepository');
const ExportService = require('./services/ExportService');
const SearchService = require('./services/SearchService');
const { formatTime } = require('./utils/timeFormatter');
const { mapSegment } = require('./utils/dataMappers');

/**
 * Main facade class that maintains backward compatibility
 * Delegates to specialized repositories and services
 */
class TranscriptStorage {
  constructor(dbPath = null) {
    // Initialize core database
    this.database = new TranscriptDatabase(dbPath);
    this.db = this.database.getDb();
    this.dbPath = this.database.dbPath;

    // Initialize repositories
    this.sessionRepo = new SessionRepository(this.db);
    this.segmentRepo = new SegmentRepository(this.db);
    this.classRepo = new ClassRepository(this.db);
    this.qaRepo = new QARepository(this.db);
    this.contextRepo = new ContextRepository(this.db);
    this.transcriptionRepo = new TranscriptionRepository(this.db, this.segmentRepo);

    // Initialize services
    this.exportService = new ExportService(this.sessionRepo, this.segmentRepo);
    this.searchService = new SearchService(this.db, this.contextRepo);
  }

  // ===== Database Lifecycle =====

  initDatabase() {
    this.database.initDatabase();
  }

  getDbSize() {
    return this.database.getDbSize();
  }

  close() {
    this.database.close();
  }

  // ===== Session Management (delegate to SessionRepository) =====

  createSession(sessionId) {
    return this.sessionRepo.createSession(sessionId);
  }

  endSession(sessionId) {
    return this.sessionRepo.endSession(sessionId);
  }

  getSession(sessionId) {
    return this.sessionRepo.getSession(sessionId);
  }

  getAllSessions(limit = 50) {
    return this.sessionRepo.getAllSessions(limit);
  }

  deleteSession(sessionId) {
    return this.sessionRepo.deleteSession(sessionId);
  }

  getStats() {
    const stats = this.sessionRepo.getStats();
    return {
      ...stats,
      dbSize: this.getDbSize(),
      dbPath: this.dbPath
    };
  }

  // ===== Segment Operations (delegate to SegmentRepository) =====

  saveSegment(segment, embedding = null) {
    return this.segmentRepo.saveSegment(segment, embedding);
  }

  saveSegments(segments, embeddings = []) {
    return this.segmentRepo.saveSegments(segments, embeddings);
  }

  getSegmentsBySession(sessionId, limit = null) {
    return this.segmentRepo.getSegmentsBySession(sessionId, limit);
  }

  getSegmentsWindow(sessionId, options = {}) {
    return this.segmentRepo.getSegmentsWindow(sessionId, options);
  }

  getFullTranscript(sessionId, includeTimestamps = true) {
    return this.segmentRepo.getFullTranscript(sessionId, includeTimestamps, formatTime);
  }

  updateSegmentText(segmentIds, text) {
    return this.segmentRepo.updateSegmentText(segmentIds, text);
  }

  // ===== Class Management (delegate to ClassRepository) =====

  upsertClass(classData) {
    return this.classRepo.upsertClass(classData);
  }

  getClass(classId) {
    return this.classRepo.getClass(classId);
  }

  listClasses() {
    return this.classRepo.listClasses();
  }

  deleteClass(classId) {
    return this.classRepo.deleteClass(classId);
  }

  archiveClass(classId, archived = true) {
    return this.classRepo.archiveClass(classId, archived);
  }

  updateClassSettings(classId, settings) {
    return this.classRepo.updateClassSettings(classId, settings);
  }

  // ===== Transcription Records (delegate to TranscriptionRepository) =====

  upsertTranscriptionRecord(record) {
    return this.transcriptionRepo.upsertTranscriptionRecord(record);
  }

  getTranscriptionRecord(id) {
    return this.transcriptionRepo.getTranscriptionRecord(id);
  }

  listTranscriptionRecords(options = {}) {
    return this.transcriptionRepo.listTranscriptionRecords(options);
  }

  deleteTranscriptionRecord(id) {
    return this.transcriptionRepo.deleteTranscriptionRecord(id);
  }

  backfillTranscriptionContent() {
    return this.transcriptionRepo.backfillTranscriptionContent();
  }

  linkOrphanedRecords() {
    return this.transcriptionRepo.linkOrphanedRecords();
  }

  backfillSessionMetrics() {
    return this.transcriptionRepo.backfillSessionMetrics();
  }

  // ===== Q&A Interactions (delegate to QARepository) =====

  saveQAInteraction(interaction) {
    return this.qaRepo.saveQAInteraction(interaction);
  }

  getQAInteractionsBySession(sessionId) {
    return this.qaRepo.getQAInteractionsBySession(sessionId);
  }

  getQAInteractionsByRecord(recordId) {
    return this.qaRepo.getQAInteractionsByRecord(recordId);
  }

  // ===== Context/Knowledge Base (delegate to ContextRepository) =====

  getClassContextSourceByHash(classId, fileHash) {
    return this.contextRepo.getClassContextSourceByHash(classId, fileHash);
  }

  getClassContextSources(classId) {
    return this.contextRepo.getClassContextSources(classId);
  }

  createClassContextSource(sourceData) {
    return this.contextRepo.createClassContextSource(sourceData);
  }

  deleteClassContextSource(sourceId) {
    return this.contextRepo.deleteClassContextSource(sourceId);
  }

  saveClassContextSegments(sourceId, classId, segments) {
    return this.contextRepo.saveClassContextSegments(sourceId, classId, segments);
  }

  getClassContextPrimer(classId, limit = 5) {
    return this.contextRepo.getClassContextPrimer(classId, limit);
  }

  getSegmentsBySource(sourceId) {
    return this.contextRepo.getSegmentsBySource(sourceId);
  }

  // ===== Export Operations (delegate to ExportService) =====

  exportAsText(sessionId) {
    return this.exportService.exportAsText(sessionId);
  }

  exportAsMarkdown(sessionId) {
    return this.exportService.exportAsMarkdown(sessionId);
  }

  exportAsJSON(sessionId) {
    return this.exportService.exportAsJSON(sessionId);
  }

  async exportAsDOCX(sessionId) {
    return this.exportService.exportAsDOCX(sessionId);
  }

  // ===== Search Operations (delegate to SearchService) =====

  searchSimilar(sessionId, queryEmbedding, limit = 10, excludeIds = []) {
    return this.searchService.searchSimilar(sessionId, queryEmbedding, limit, excludeIds);
  }

  searchSimilarClass(classId, queryEmbedding, limit = 10, excludeIds = []) {
    return this.searchService.searchSimilarClass(classId, queryEmbedding, limit, excludeIds);
  }

  cosineSimilarity(vecA, vecB) {
    return this.searchService.cosineSimilarity(vecA, vecB);
  }

  // ===== Utility Methods =====

  formatTime(ms) {
    return formatTime(ms);
  }

  mapSegment(row) {
    return mapSegment(row);
  }
}

module.exports = TranscriptStorage;
