// src/renderer/core/state.js

/**
 * Centralized state management for the renderer process
 */

// Drag state
export const dragState = {
  isDragging: false,
  dragOffset: { x: 0, y: 0 }
};

// Transcription state
export const transcriptionState = {
  isRecording: false,
  audioService: null,
  transcriptLines: [],
  currentSessionId: null,
  totalSegmentCount: 0,
  transcriptDisplayEl: null,
  shouldAutoScroll: true
};

// Lost recap state
export const lostState = {
  sessionId: null,
  startedAt: null,
  classId: null,
  recordId: null,
  markers: [],
  queue: [],
  processing: false,
  lastTriggerAt: 0,
  classes: null,
};

// Lost recap limits and configuration
export const LOST_LIMITS = {
  windowMs: 8 * 60 * 1000,
  maxWindowMs: 12 * 60 * 1000,
  minElapsedMs: 90 * 1000,
  minGapMs: 60 * 1000,
  includePrereq: 2,
  maxSegments: 450,
  maxExcerptChars: 6000,
  contextSnippetLimit: 4,
};

// Lost UI element references
export const lostUIRefs = {
  buttonEl: null,
  timelineEl: null,
  recapListEl: null,
  statusEl: null
};

// Appearance state
export const appearanceState = {
  theme: 'system',
  accentHex: '#6366f1',
  transparency: 0,
};
