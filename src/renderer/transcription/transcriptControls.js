// src/renderer/transcription/transcriptControls.js

import { transcriptionState } from '../core/state.js';
import { showPlaceholderText } from '../ui/notifications.js';

/**
 * Transcript control functions - clear, scroll, counter, etc.
 */

/**
 * Update segment counter display
 * @param {number} count - Number of segments
 */
export function updateSegmentCounter(count) {
  const counterEl = document.getElementById('segment-counter');
  const textEl = document.getElementById('segment-count-text');

  if (counterEl && textEl) {
    const total = count;

    if (total > 0) {
      counterEl.classList.remove('hidden');
      textEl.textContent = `${total} segment${total !== 1 ? 's' : ''}`;
    } else {
      counterEl.classList.add('hidden');
    }
  }
}

/**
 * Clear transcript content
 */
export function clearTranscript() {
  const finalTextEl = document.getElementById('final-text');
  const interimTextEl = document.getElementById('interim-text');

  if (finalTextEl) {
    finalTextEl.innerHTML = '<div class="placeholder-text" id="placeholder-text">Ready for transcription.<br /><small>Press the record button or use Ctrl + Shift + T to toggle the overlay.</small></div>';
  }

  if (interimTextEl) {
    interimTextEl.textContent = '';
  }

  // Reset transcript data
  transcriptionState.transcriptLines = [];
  transcriptionState.totalSegmentCount = 0;
  updateSegmentCounter(0);

  // Show placeholder
  showPlaceholderText();
}

/**
 * Initialize transcript controls
 */
export function initializeTranscriptControls() {
  const scrollToBottomBtn = document.getElementById('scroll-to-bottom');
  const clearTranscriptBtn = document.getElementById('clear-transcript');

  if (scrollToBottomBtn) {
    scrollToBottomBtn.addEventListener('click', () => {
      if (transcriptionState.transcriptDisplayEl) {
        transcriptionState.transcriptDisplayEl.scrollTop = transcriptionState.transcriptDisplayEl.scrollHeight;
        transcriptionState.shouldAutoScroll = true;
      }
    });
  }

  if (clearTranscriptBtn) {
    clearTranscriptBtn.addEventListener('click', () => {
      if (confirm('Clear all transcript content?')) {
        clearTranscript();
      }
    });
  }
}
