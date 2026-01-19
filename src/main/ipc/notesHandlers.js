// src/main/ipc/notesHandlers.js
// Manual notes IPC handlers

const { ipcMain } = require('electron');
const { services } = require('../core/state');
const { ensureTranscriptStorage } = require('../services/storageService');
const { ensureAiPipeline } = require('../services/aiPipelineService');
const { sendToAll } = require('../utils/messaging');

/**
 * Setup notes IPC handlers
 */
function setupNotesHandlers() {
  ipcMain.handle('notes:save-with-ai', async (_event, payload) => {
    try {
      // 1. Validate input
      const { title, classId, text } = payload;
      if (!title?.trim() || !text?.trim()) {
        return { success: false, error: 'Title and text are required' };
      }
      if (text.length < 100) {
        return { success: false, error: 'Note must be at least 100 characters' };
      }

      console.log('[NOTES] Saving note:', { title: title.trim(), textLength: text.length, classId });

      // 2. Ensure services
      ensureTranscriptStorage();
      ensureAiPipeline();

      // 3. Generate unique IDs
      const timestamp = Date.now();
      const randomId = Math.random().toString(36).slice(2, 8);
      const sessionId = `manual_note_${timestamp}_${randomId}`;
      const recordId = `record_${timestamp}_${randomId}`;

      // 4. Split text into segments
      const segments = splitIntoSegments(text, { maxChars: 800, minChars: 500 });
      console.log('[NOTES] Created', segments.length, 'segments');

      // 5. Create session
      services.transcriptStorage.createSession(sessionId);
      console.log('[NOTES] Created session:', sessionId);

      // 6. Save all segments with synthetic timestamps
      segments.forEach((segment, index) => {
        services.transcriptStorage.saveSegment(
          {
            id: `manual_seg_${timestamp}_${index}`,
            sessionId: sessionId,
            text: segment.text,
            startMs: index * 1000,
            endMs: (index + 1) * 1000,
            timestamp: timestamp + index * 1000,
          },
          null
        ); // No embeddings for now
      });
      console.log('[NOTES] Saved', segments.length, 'segments');

      // 7. End session to calculate stats
      const sessionStats = services.transcriptStorage.endSession(sessionId);
      console.log('[NOTES] Session stats:', sessionStats);

      // 8. Generate AI summary (2-minute timeout)
      let summary = null;
      let keyPoints = null;
      let actionItems = null;
      let aiSuccess = false;

      try {
        console.log('[NOTES] Starting AI processing...');
        const promptContext = {
          globalGuidelines: services.modelContext?.globalGuidelines,
          classGuidelines: classId ? services.modelContext?.classContexts?.[classId] : null,
        };

        summary = await services.aiPipeline.generateFinalSummary(text, promptContext);
        aiSuccess = true;
        console.log('[NOTES] AI summary generated successfully');

        // Parse for key points and action items (basic extraction)
        keyPoints = extractKeyPoints(summary);
        actionItems = extractActionItems(text);
      } catch (error) {
        console.error('[NOTES] AI processing failed:', error);
        summary = 'AI processing failed. Your note has been saved.';
      }

      // 9. Create transcription record
      const record = {
        id: recordId,
        sessionId: sessionId,
        classId: classId || null,
        title: title.trim(),
        createdAt: timestamp,
        durationMinutes: Math.ceil(sessionStats.duration / 60000) || 0,
        wordCount: sessionStats.wordCount || text.split(/\s+/).length,
        status: aiSuccess ? 'completed' : 'draft',
        summary: summary,
        keyPoints: keyPoints,
        actionItems: actionItems,
        content: text, // Store full text
        tags: ['manual-entry'],
        flagged: 0,
      };

      services.transcriptStorage.upsertTranscriptionRecord(record);
      console.log('[NOTES] Transcription record created:', recordId);

      // Broadcast to all renderer processes so UI updates immediately
      sendToAll('transcription-record:update', {
        id: recordId,
        title: title.trim(),
        classId: classId || null,
        sessionId: sessionId,
        durationMinutes: Math.ceil(sessionStats.duration / 60000) || 0,
        wordCount: sessionStats.wordCount || text.split(/\s+/).length,
        segmentCount: segments.length,
        summary: summary,
        keyPoints: keyPoints,
        actionItems: actionItems,
        createdAt: timestamp,
        status: aiSuccess ? 'completed' : 'draft',
      });
      console.log('[NOTES] Broadcasted transcription-record:update event');

      // 10. Return success with record
      return {
        success: true,
        record: {
          id: recordId,
          title: title.trim(),
          sessionId: sessionId,
        },
        aiSuccess: aiSuccess,
        segmentCount: segments.length,
      };
    } catch (error) {
      console.error('[NOTES] Save failed:', error);
      return { success: false, error: String(error.message || error) };
    }
  });
}

/**
 * Helper: Split text into segments at paragraph boundaries
 * @param {string} text - The text to split
 * @param {object} options - Segmentation options
 * @returns {Array<{text: string}>} Array of segment objects
 */
function splitIntoSegments(text, { maxChars = 800, minChars = 500 }) {
  const segments = [];
  const paragraphs = text.split(/\n\n+/);

  let currentSegment = '';

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) continue;

    // If adding this paragraph would exceed max, save current and start new
    if (currentSegment && currentSegment.length + trimmed.length + 2 > maxChars) {
      if (currentSegment.length >= minChars) {
        segments.push({ text: currentSegment.trim() });
        currentSegment = trimmed;
      } else {
        // Current too short, add this para even if exceeds max
        currentSegment += '\n\n' + trimmed;
      }
    } else {
      // Add to current segment
      currentSegment += (currentSegment ? '\n\n' : '') + trimmed;
    }
  }

  // Add final segment
  if (currentSegment.trim()) {
    segments.push({ text: currentSegment.trim() });
  }

  return segments.length > 0 ? segments : [{ text: text.trim() }];
}

/**
 * Helper: Extract key points from summary (simple implementation)
 * @param {string} summary - The AI-generated summary
 * @returns {Array<string>|null} Array of key points or null
 */
function extractKeyPoints(summary) {
  if (!summary) return null;

  // Look for bullet points or numbered lists
  const bulletPattern = /^[•\-\*]\s+(.+)$/gm;
  const matches = [...summary.matchAll(bulletPattern)];

  if (matches.length > 0) {
    return matches.slice(0, 5).map((m) => m[1].trim());
  }

  // Fallback: First 3-5 sentences
  const sentences = summary.split(/[.!?]+/).filter((s) => s.trim().length > 20);
  return sentences.slice(0, 3).map((s) => s.trim());
}

/**
 * Helper: Extract action items from text (simple implementation)
 * @param {string} text - The note text
 * @returns {Array<{title: string, owner: null, due: null}>|null} Array of action items or null
 */
function extractActionItems(text) {
  const actionPattern = /(todo|action|task|need to|must|should|remember to)[\s:]+(.+?)(?:\.|$)/gi;
  const matches = [...text.matchAll(actionPattern)];

  if (matches.length > 0) {
    return matches.slice(0, 5).map((m) => ({
      title: m[2].trim(),
      owner: null,
      due: null,
    }));
  }

  return null;
}

module.exports = { setupNotesHandlers };
