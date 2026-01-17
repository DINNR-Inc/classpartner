// src/main/ipc/transcriptionHandlers.js
// Transcription lifecycle IPC handlers

const { ipcMain, app } = require('electron');
const Store = require('electron-store');
const { services, session } = require('../core/state');
const { initializeDeepgramService, setupDeepgramEventHandlers } = require('../services/deepgramService');
const { ensureTranscriptStorage } = require('../services/storageService');
const { ensureAiPipeline } = require('../services/aiPipelineService');
const { sendToAll } = require('../utils/messaging');

const store = new Store();

/**
 * Setup transcription IPC handlers
 */
function setupTranscriptionHandlers() {
  // Manual transcript enqueue
  ipcMain.on('transcript:final', (_evt, seg) => {
    if (services.aiPipeline && seg?.text) {
      services.aiPipeline.enqueueSegment(seg);
      sendToAll('ai:log', { message: 'enqueued segment', textPreview: seg.text.slice(0, 60) });
    }
  });

  // Start transcription
  ipcMain.handle('start-transcription', async (_event, metadata = {}) => {
    try {
      const apiKey = process.env.DEEPGRAM_API_KEY;
      if (!apiKey) {
        console.error('[TRANSCRIPTION] DEEPGRAM_API_KEY not found in environment');
        console.log('[TRANSCRIPTION] app.isPackaged:', app.isPackaged);
        console.log('[TRANSCRIPTION] process.resourcesPath:', process.resourcesPath);
        return { success: false, error: 'Deepgram API key not found. Check console logs for .env loading status.' };
      }

      if (!services.deepgram) {
        initializeDeepgramService(apiKey);
        setupDeepgramEventHandlers((segment) => {
          if (services.aiPipeline) {
            services.aiPipeline.enqueueSegment(segment);
          }
        });
      }
      ensureTranscriptStorage();
      ensureAiPipeline();

      // Create session with classId resolution (fallback to last used class)
      const existingClassId = session.currentSessionMeta?.classId ?? null;
      const existingRecordId = session.currentSessionMeta?.recordId ?? null;
      const recordId = typeof metadata?.recordId === 'string' ? metadata.recordId : existingRecordId;

      // Resolve classId with fallback strategy
      let classId = null;
      let classIdSource = 'none';

      if (typeof metadata?.classId === 'string' && metadata.classId) {
        // Explicitly provided - use it and save as last used
        classId = metadata.classId;
        classIdSource = 'explicit';
        store.set('lastUsedClassId', classId);
        console.log(`[MAIN] Using class context: ${classId} (explicitly provided)`);
      } else if (existingClassId) {
        // Use existing session classId
        classId = existingClassId;
        classIdSource = 'existing-session';
        console.log(`[MAIN] Using class context: ${classId} (from current session)`);
      } else {
        // Fallback to last used classId from store
        const lastUsedClassId = store.get('lastUsedClassId');
        if (lastUsedClassId) {
          classId = lastUsedClassId;
          classIdSource = 'fallback';
          console.log(`[MAIN] Using class context: ${classId} (from last session)`);
        } else {
          console.log('[MAIN] No class context available (generic mode)');
        }
      }

      session.currentSessionId = 'session_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2);
      session.currentSessionMeta = {
        classId: classId ?? null,
        recordId: recordId ?? null,
      };
      const nowTs = Date.now();
      services.transcriptStorage.createSession(session.currentSessionId);
      session.currentSessionStartedAt = nowTs;

      // Notify AI worker of session start
      services.aiPipeline.worker.postMessage({
        type: 'session:start',
        payload: {
          sessionId: session.currentSessionId,
          classId: session.currentSessionMeta.classId,
        },
      });

      // Log session-class association for debugging
      console.log(`[SESSION] Started session ${session.currentSessionId} with classId: ${classId || 'none'} (source: ${classIdSource})`);
      if (classId) {
        console.log(`[SESSION] AI worker will search class materials for classId: ${classId}`);
      } else {
        console.warn(`[SESSION] No classId - AI chat will NOT include uploaded class materials`);
      }

      await services.deepgram.connect();
      console.log('[MAIN] Transcription started with session:', session.currentSessionId);

      // Link the sessionId to the transcription record immediately
      if (recordId && services.transcriptStorage) {
        try {
          const existingRecord = services.transcriptStorage.getTranscriptionRecord(recordId);
          if (existingRecord) {
            services.transcriptStorage.upsertTranscriptionRecord({
              ...existingRecord,
              sessionId: session.currentSessionId,
            });
            console.log('[MAIN] Linked session', session.currentSessionId, 'to record', recordId);
          } else {
            // Create a minimal record if it doesn't exist
            services.transcriptStorage.upsertTranscriptionRecord({
              id: recordId,
              sessionId: session.currentSessionId,
              classId: classId ?? null,
              title: metadata?.title || `Session ${session.currentSessionId}`,
              createdAt: nowTs,
              status: 'in-progress',
            });
            console.log('[MAIN] Created record', recordId, 'with session', session.currentSessionId);
          }
        } catch (linkError) {
          console.error('[MAIN] Failed to link session to record:', linkError);
        }
      }

      return { success: true, message: 'Transcription started', sessionId: session.currentSessionId };
    } catch (error) {
      return { success: false, error: `Failed to start transcription: ${error.message}` };
    }
  });

  // Stop transcription
  ipcMain.handle('stop-transcription', async (_event, options = {}) => {
    try {
      // Extract elapsed time from overlay (in seconds)
      const elapsedSeconds = typeof options?.elapsedSeconds === 'number' ? options.elapsedSeconds : null;

      services.deepgram?.disconnect();
      services.aiPipeline?.flush();

      // End session in storage but DON'T clear AI worker's context
      // This allows AI queries to work after recording stops
      if (session.currentSessionId && services.transcriptStorage) {
        const sessionStats = services.transcriptStorage.endSession(session.currentSessionId);
        console.log('[MAIN] Session ended:', session.currentSessionId, sessionStats);

        // Update the transcription record with session stats
        const recordId = session.currentSessionMeta?.recordId;

        // Generate comprehensive summary from full transcript
        let comprehensiveSummary = null;
        try {
          // Get all segments for this session to build the full transcript
          const segments = services.transcriptStorage.getSegmentsBySession(session.currentSessionId);
          if (segments && segments.length > 0) {
            const fullTranscript = segments.map((s) => s.text).join(' ');

            // Only generate summary if we have meaningful content (at least 200 chars)
            if (fullTranscript.length > 200 && services.aiPipeline) {
              console.log('[MAIN] Generating comprehensive summary for', fullTranscript.length, 'chars');

              comprehensiveSummary = await services.aiPipeline.generateFinalSummary(fullTranscript, {});
              console.log('[MAIN] Comprehensive summary generated:', comprehensiveSummary?.length, 'chars');
            }
          }
        } catch (summaryError) {
          console.error('[MAIN] Failed to generate comprehensive summary:', summaryError);
          // Continue without comprehensive summary - don't fail the stop operation
        }

        if (recordId) {
          try {
            const existingRecord = services.transcriptStorage.getTranscriptionRecord(recordId);
            if (existingRecord) {
              // Use elapsed time from overlay if available, otherwise fall back to session stats
              // elapsedSeconds is in seconds, convert to minutes
              const durationMinutes = elapsedSeconds !== null
                ? Math.max(1, Math.ceil(elapsedSeconds / 60))
                : (sessionStats.duration ? Math.max(1, Math.round(sessionStats.duration / 60000)) : 0);

              console.log('[MAIN] Duration calculation:', {
                elapsedSeconds,
                sessionStatsDuration: sessionStats.duration,
                durationMinutes,
                source: elapsedSeconds !== null ? 'overlay-timer' : 'session-stats',
              });

              const updatePayload = {
                ...existingRecord,
                durationMinutes,
                wordCount: sessionStats.wordCount || 0,
              };

              // Add comprehensive summary if we generated one
              if (comprehensiveSummary) {
                updatePayload.summary = comprehensiveSummary;
              }

              services.transcriptStorage.upsertTranscriptionRecord(updatePayload);
              console.log('[MAIN] Updated record', recordId, 'with session stats:', {
                durationMinutes,
                wordCount: sessionStats.wordCount,
                segmentCount: sessionStats.segmentCount,
                hasSummary: !!comprehensiveSummary,
              });

              // Notify renderer of updated record including duration
              sendToAll('transcription-record:update', {
                id: recordId,
                durationMinutes,
                wordCount: sessionStats.wordCount || 0,
                segmentCount: sessionStats.segmentCount || 0,
                ...(comprehensiveSummary ? { summary: comprehensiveSummary } : {}),
              });
            }
          } catch (updateError) {
            console.error('[MAIN] Failed to update record with session stats:', updateError);
          }
        }

        // NOTE: We intentionally DON'T send session:end to AI worker
        // This preserves context for AI queries after recording stops
        // The AI worker will reset when a new session starts

        const returnSessionId = session.currentSessionId;
        // Keep session ID and meta so AI queries can still work
        // session.currentSessionId = null;
        // session.currentSessionMeta = { classId: null, recordId: null };
        session.currentSessionStartedAt = null;
        return {
          success: true,
          message: 'Transcription stopped',
          sessionId: returnSessionId,
          stats: sessionStats,
          hasSummary: !!comprehensiveSummary,
        };
      }

      return { success: true, message: 'Transcription stopped' };
    } catch (error) {
      return { success: false, error: `Failed to stop transcription: ${error.message}` };
    }
  });

  // Send audio data
  ipcMain.handle('send-audio-data', async (_e, audioArray) => {
    try {
      if (services.deepgram?.isConnectedToDeepgram()) {
        const buffer = new Uint8Array(audioArray);
        const success = services.deepgram.sendAudio(buffer);
        return { success };
      }
      return { success: false, error: 'Not connected to Deepgram' };
    } catch (error) {
      return { success: false, error: error.message };
    }
  });

  // Get transcription status
  ipcMain.handle('get-transcription-status', () => {
    if (services.deepgram) {
      return { connected: services.deepgram.isConnectedToDeepgram(), status: services.deepgram.getConnectionStatus() };
    }
    return { connected: false, status: 'disconnected' };
  });
}

module.exports = { setupTranscriptionHandlers };
