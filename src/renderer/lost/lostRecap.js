// src/renderer/lost/lostRecap.js
// Lost Recap generation and processing logic
// Extracted from renderer.js lines 1442-1707

import { LOST_LIMITS } from '../core/state.js';
import { formatRelativeTimestamp } from '../utils/timeFormatter.js';
import { fetchCourseContext } from './lostContext.js';
import { buildLostPrompts } from './lostPrompts.js';

/**
 * Run Lost Recap generation for a marker
 * @param {Object} marker - Lost marker object
 */
export async function runLostRecap(marker) {
  const transcriptWindow = await fetchTranscriptWindow(marker);
  const segments = transcriptWindow.segments || [];
  if (!segments.length) {
    throw new Error('Not enough transcript yet — try again in a moment.');
  }
  marker.excerpt = formatTranscriptExcerpt(segments, transcriptWindow.session?.startTime);
  const windowMinutes = Math.max(
    1,
    Math.round(
      Math.min(LOST_LIMITS.windowMs, transcriptWindow.rangeMs ?? LOST_LIMITS.windowMs) / 60000
    )
  );

  const contextInfo = await fetchCourseContext(marker.classId);
  const prompts = buildLostPrompts(marker, marker.excerpt, contextInfo, windowMinutes);
  if (!window.ai?.lostRecap) {
    throw new Error('AI bridge unavailable');
  }

  const aiResult = await window.ai.lostRecap({
    systemPrompt: prompts.systemPrompt,
    userPrompt: prompts.userPrompt,
    temperature: 0.22,
    responseFormat: { type: 'json_object' },
  });

  if (!aiResult) throw new Error('AI did not respond');
  if (aiResult.success === false) {
    throw new Error(aiResult.error || 'AI request failed');
  }

  const raw = aiResult.result || aiResult.payload?.result || '';
  const structured = parseLostRecapResponse(raw);
  marker.structured = structured;
  marker.summary = structured?.summary || structured?.bullets || null;

  await persistLostRecap(marker, structured, raw, marker.excerpt);
}

/**
 * Fetch transcript window for a marker
 * @param {Object} marker - Lost marker object
 * @returns {Object} Transcript window data
 */
async function fetchTranscriptWindow(marker) {
  if (!window.transcriptStorage?.getSegmentWindow) {
    return { segments: [], session: null, rangeMs: LOST_LIMITS.windowMs };
  }
  const response = await window.transcriptStorage.getSegmentWindow({
    sessionId: marker.sessionId,
    cutoffMs: marker.cutoffMs,
    windowMs: LOST_LIMITS.windowMs,
    includePrereq: LOST_LIMITS.includePrereq,
    limit: LOST_LIMITS.maxSegments,
  });
  if (!response?.success) {
    throw new Error(response?.error || 'Failed to read transcript window');
  }
  const segments = Array.isArray(response.segments) ? response.segments : [];
  const startMs = segments[0]?.absoluteMs ?? segments[0]?.startMs ?? marker.cutoffMs;
  const endMs =
    segments[segments.length - 1]?.absoluteMs ??
    segments[segments.length - 1]?.endMs ??
    marker.cutoffMs;
  const rangeMs = Math.max(0, endMs - startMs);
  return {
    segments,
    session: response.session || null,
    rangeMs,
  };
}

/**
 * Format transcript excerpt from segments
 * @param {Array} segments - Segment array
 * @param {number} sessionStart - Session start time
 * @returns {string} Formatted excerpt
 */
function formatTranscriptExcerpt(segments, sessionStart) {
  const lines = segments
    .map((seg) => {
      const ts = formatRelativeTimestamp(
        seg.absoluteMs ?? seg.startMs ?? seg.timestamp ?? Date.now(),
        sessionStart
      );
      return `[${ts}] ${seg.text}`.trim();
    })
    .filter(Boolean);
  let excerpt = lines.join('\n');
  if (excerpt.length > LOST_LIMITS.maxExcerptChars) {
    excerpt = excerpt.slice(excerpt.length - LOST_LIMITS.maxExcerptChars);
    const firstBreak = excerpt.indexOf('\n');
    if (firstBreak > 0) {
      excerpt = excerpt.slice(firstBreak + 1);
    }
  }
  return excerpt;
}

/**
 * Parse Lost Recap response from AI
 * @param {string} text - Raw AI response text
 * @returns {Object|null} Parsed structured response
 */
function parseLostRecapResponse(text) {
  if (!text) return null;
  const cleaned = stripJsonPayload(text);
  try {
    return JSON.parse(cleaned);
  } catch {
    try {
      const start = cleaned.indexOf('{');
      const end = cleaned.lastIndexOf('}');
      if (start !== -1 && end !== -1) {
        return JSON.parse(cleaned.slice(start, end + 1));
      }
    } catch {
      /* ignore */
    }
  }

  const fallbackSummary = cleaned
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 4);
  return { summary: fallbackSummary };
}

/**
 * Strip JSON payload markers
 * @param {string} text - Text with possible JSON markers
 * @returns {string} Cleaned text
 */
function stripJsonPayload(text) {
  return text.replace(/```(?:json)?/gi, '```').replace(/```/g, '').trim();
}

/**
 * Persist Lost Recap (no longer saves as separate transcription records)
 * @param {Object} marker - Lost marker object
 * @param {Object} structured - Structured recap data
 * @param {string} rawText - Raw AI response
 * @param {string} excerpt - Transcript excerpt
 */
async function persistLostRecap(marker, structured, rawText, excerpt) {
  // No longer persist lost recaps as separate transcription records
  // The recap is displayed in the overlay panel only
  marker.savedRecordId = `lostrecap_${marker.sessionId}_${Math.round(marker.markerMs)}`;
}
