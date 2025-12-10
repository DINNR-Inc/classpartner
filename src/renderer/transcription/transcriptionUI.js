// src/renderer/transcription/transcriptionUI.js

import { transcriptionState } from '../core/state.js';
import { updateAudioLevel } from '../audio/audioLevels.js';
import { updateSegmentCounter } from './transcriptControls.js';

/**
 * Transcription UI updates - recording state, transcript display, etc.
 */

/**
 * Update recording UI state
 * @param {boolean} recording - Whether recording is active
 */
export function updateRecordingUI(recording) {
  const recordBtn = document.getElementById('record-btn');
  const recordText = document.getElementById('record-text');
  const recordingIndicator = document.getElementById('recording-indicator');
  const audioLevelContainer = document.getElementById('audio-level-container');

  if (!recordBtn || !recordText || !recordingIndicator || !audioLevelContainer) return;

  if (recording) {
    recordBtn.classList.add('recording');
    recordBtn.title = 'Stop Recording';
    recordText.textContent = 'Stop';
    recordingIndicator.classList.remove('hidden');
    audioLevelContainer.classList.remove('hidden');
    recordBtn.setAttribute('aria-pressed', 'true');
  } else {
    recordBtn.classList.remove('recording');
    recordBtn.title = 'Start Recording';
    recordText.textContent = 'Start';
    recordingIndicator.classList.add('hidden');
    audioLevelContainer.classList.add('hidden');
    recordBtn.setAttribute('aria-pressed', 'false');
    // Reset audio level when stopping
    updateAudioLevel(0);
  }
}

/**
 * Handle incoming transcription data
 * @param {Object} data - Transcription data
 */
export function handleTranscriptionData(data) {
  const interimTextEl = document.getElementById('interim-text');
  const finalTextEl = document.getElementById('final-text');

  if (data.is_final) {
    // Only clear interim text and add to final if we have actual content
    if (data.text.trim()) {
      interimTextEl.textContent = '';
      addTranscriptLine(data.text, data.confidence);
    }
    // Don't clear interim text for empty final results - this preserves ongoing interim text
  } else {
    // Show interim text (real-time transcription)
    interimTextEl.textContent = data.text;
  }

  if (transcriptionState.transcriptDisplayEl && transcriptionState.shouldAutoScroll) {
    transcriptionState.transcriptDisplayEl.scrollTop = transcriptionState.transcriptDisplayEl.scrollHeight;
  }
}

/**
 * Add a transcript line to the display
 * @param {string} text - Transcript text
 * @param {number} confidence - Confidence score (0-1)
 */
export function addTranscriptLine(text, confidence) {
  const finalTextEl = document.getElementById('final-text');
  if (!finalTextEl) return;

  // Remove placeholder if it exists
  const placeholder = document.getElementById('placeholder-text');
  if (placeholder) {
    placeholder.remove();
  }

  // Create span for this text segment instead of div (inline element)
  const span = document.createElement('span');
  span.className = 'transcript-segment';

  // Add confidence class
  if (confidence >= 0.8) {
    span.classList.add('high-confidence');
  } else if (confidence >= 0.6) {
    span.classList.add('medium-confidence');
  } else {
    span.classList.add('low-confidence');
  }

  // Mark as recent
  span.classList.add('recent');
  setTimeout(() => span.classList.remove('recent'), 3000);

  span.textContent = text + ' '; // Add space after each segment

  // Add to transcript
  transcriptionState.transcriptLines.push({
    text: text,
    confidence: confidence,
    timestamp: Date.now(),
    element: span
  });

  // Increment total segment count
  transcriptionState.totalSegmentCount++;
  updateSegmentCounter(transcriptionState.totalSegmentCount);

  // Keep all segments - no removal for full history
  finalTextEl.appendChild(span);
}

/**
 * Setup transcript scroll tracking
 */
export function setupTranscriptScrollTracking() {
  transcriptionState.transcriptDisplayEl = document.getElementById('transcript-display');
  if (!transcriptionState.transcriptDisplayEl) return;
  transcriptionState.shouldAutoScroll = true;
  transcriptionState.transcriptDisplayEl.addEventListener('scroll', () => {
    const { scrollTop, scrollHeight, clientHeight } = transcriptionState.transcriptDisplayEl;
    transcriptionState.shouldAutoScroll = scrollTop + clientHeight >= scrollHeight - 32;
  });
}
