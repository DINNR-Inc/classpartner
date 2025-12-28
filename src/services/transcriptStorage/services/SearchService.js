// src/services/transcriptStorage/services/SearchService.js

/**
 * Service for vector similarity search and related operations
 */
class SearchService {
  constructor(db, contextRepository) {
    this.db = db;
    this.contextRepository = contextRepository;
  }

  /**
   * Calculate cosine similarity between two vectors
   * @param {Float32Array} vecA - First vector
   * @param {Float32Array} vecB - Second vector
   * @returns {number} Similarity score
   */
  cosineSimilarity(vecA, vecB) {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    normA = Math.sqrt(normA);
    normB = Math.sqrt(normB);

    if (normA === 0 || normB === 0) return 0;
    return dotProduct / (normA * normB);
  }

  /**
   * Search for similar segments in a session
   * @param {string} sessionId - Session identifier
   * @param {Float32Array} queryEmbedding - Query embedding vector
   * @param {number} limit - Maximum number of results
   * @param {Array} excludeIds - IDs to exclude from results
   * @returns {Array} List of similar segments with scores
   */
  searchSimilar(sessionId, queryEmbedding, limit = 10, excludeIds = []) {
    // Load segments with embeddings from this session
    // Note: No LIMIT to ensure ALL segments are searchable (even in 2-hour+ lectures)
    const segments = this.db.prepare(`
      SELECT * FROM segments
      WHERE sessionId = ? AND embedding IS NOT NULL
      ORDER BY timestamp DESC
    `).all(sessionId);

    if (segments.length === 0) {
      return [];
    }

    // Compute cosine similarity
    const hits = [];
    for (const seg of segments) {
      if (excludeIds.includes(seg.id)) continue;

      try {
        const embedding = new Float32Array(JSON.parse(seg.embedding));
        const score = this.cosineSimilarity(queryEmbedding, embedding);
        hits.push({ score, segment: seg });
      } catch (e) {
        console.warn('[SearchService] Failed to parse embedding for segment:', seg.id);
      }
    }

    // Sort by score and return top k
    hits.sort((a, b) => b.score - a.score);
    return hits.slice(0, limit);
  }

  /**
   * Search for similar segments in class context
   * @param {string} classId - Class identifier
   * @param {Float32Array} queryEmbedding - Query embedding vector
   * @param {number} limit - Maximum number of results
   * @param {Array} excludeIds - IDs to exclude from results
   * @returns {Array} List of similar context segments with scores
   */
  searchSimilarClass(classId, queryEmbedding, limit = 10, excludeIds = []) {
    const rows = this.contextRepository.getClassContextSegmentsWithEmbeddings(classId);

    if (!rows.length) return [];

    const hits = [];
    for (const row of rows) {
      if (excludeIds.includes(row.id)) continue;
      try {
        const embedding = new Float32Array(JSON.parse(row.embedding));
        const score = this.cosineSimilarity(queryEmbedding, embedding);
        hits.push({
          score,
          segment: {
            id: row.id,
            sourceId: row.sourceId,
            classId: row.classId,
            orderIndex: row.orderIndex,
            text: row.text,
            metadata: row.metadata ? JSON.parse(row.metadata) : null,
          },
        });
      } catch (error) {
        console.warn('[SearchService] Failed to parse context embedding for segment:', row.id);
      }
    }

    hits.sort((a, b) => b.score - a.score);
    return hits.slice(0, limit);
  }
}

module.exports = SearchService;
