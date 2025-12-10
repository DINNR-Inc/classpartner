// src/renderer/index.js
// Main coordinator for the refactored renderer modules
// Orchestrates initialization and module coordination

import { transcriptionState } from './core/state.js';
import { initializeAppearance } from './ui/appearance.js';
import { initializeWindowControls, setRecordingCallbacks, setDownloadCallback, setCurrentSessionId } from './ui/windowControls.js';
import { initializeContextMenu, updateAlwaysOnTopStatus } from './ui/contextMenu.js';
import { initializePanelToggles, initializeLostPanelToggle } from './ui/panels.js';
import { initializeResponsiveLayout } from './ui/layout.js';
import { createBrowserAudioService } from './audio/audioService.js';
import { initializeMicGain } from './audio/micGain.js';
import { startRecording, stopRecording, setTranscriptionCallbacks } from './transcription/transcriptionCore.js';
import { setupTranscriptionEventListeners } from './transcription/transcriptionEvents.js';
import { setupTranscriptScrollTracking } from './transcription/transcriptionUI.js';
import { initializeTranscriptControls } from './transcription/transcriptControls.js';
import { initializeAIProcessing, setupAIUpdateListener } from './ai/aiProcessing.js';
import { setupQnABox } from './ai/qaBox.js';
import { initializeLostRecapUI } from './lost/lostUI.js';
import { onSessionStarted, syncLostSessionState } from './lost/lostCore.js';
import { downloadTranscript } from './features/download.js';
import { setupResizeHandles } from './features/resize.js';
import { initializeKeyboardShortcuts, initializeDragPrevention, initializeDragFunctionality } from './features/keyboardShortcuts.js';
import { showNotification } from './ui/notifications.js';

/**
 * Initialize audio service
 */
function initializeAudioService() {
  try {
    if (typeof window !== 'undefined' && window.AudioService) {
      transcriptionState.audioService = new window.AudioService();
    } else {
      // Create a simple audio service for the browser context
      transcriptionState.audioService = createBrowserAudioService();
    }
  } catch (error) {
    console.error('Failed to initialize audio service:', error);
    showNotification('Failed to initialize audio system');
  }
}

/**
 * Initialize all renderer functionality
 */
function initialize() {
  console.log('Classroom Assistant Overlay initialized');

  // Initialize audio service first
  initializeAudioService();

  // Set up callbacks for cross-module communication
  setRecordingCallbacks(startRecording, stopRecording);
  setDownloadCallback(() => downloadTranscript(transcriptionState.currentSessionId));
  setTranscriptionCallbacks(onSessionStarted, syncLostSessionState);

  // Initialize appearance and theming
  void initializeAppearance();

  // Initialize UI components
  initializeWindowControls();
  initializeContextMenu();
  initializeDragFunctionality();
  initializePanelToggles();
  initializeLostPanelToggle();
  initializeResponsiveLayout();

  // Initialize transcription
  setupTranscriptionEventListeners();
  setupTranscriptScrollTracking();
  initializeTranscriptControls();

  // Initialize audio
  initializeMicGain(transcriptionState.audioService);

  // Initialize AI
  initializeAIProcessing();
  setupQnABox();

  // Setup AI update listener for backward compatibility
  setupAIUpdateListener((payload) => {
    const summaryEl = document.querySelector('#ai-summary');
    const actionsEl = document.querySelector('#ai-actions');
    const tagsEl = document.querySelector('#ai-keywords');

    if (summaryEl) {
      const summary = typeof payload.summary === 'string' && payload.summary.trim().length
        ? payload.summary
        : 'Waiting for conversation...';
      summaryEl.textContent = summary;
      summaryEl.classList.toggle('placeholder', summary === 'Waiting for conversation...');
    }
    if (actionsEl) {
      actionsEl.innerHTML = (payload.actions || [])
        .map((action) => {
          const title = action.title || action;
          const owner = action.owner ? ` — ${action.owner}` : '';
          const due = action.due ? ` (due ${action.due})` : '';
          return `<li>${title}${owner}${due}</li>`;
        })
        .join('');
      if (!payload.actions || payload.actions.length === 0) {
        actionsEl.innerHTML = '<li class="placeholder">No action items detected</li>';
      }
    }
    if (tagsEl) {
      if (payload.keywords && payload.keywords.length) {
        tagsEl.innerHTML = payload.keywords.map((keyword) => `<span class="keyword-chip">${keyword}</span>`).join('');
      } else {
        tagsEl.innerHTML = '<span class="keyword-chip placeholder">No keywords yet</span>';
      }
    }
  });

  // Initialize Lost Recap
  void initializeLostRecapUI();

  // Initialize features
  setupResizeHandles();
  initializeKeyboardShortcuts();
  initializeDragPrevention();

  // Update always on top status
  updateAlwaysOnTopStatus();

  // AI event listeners
  window.ai?.onLog?.((m) => console.log('[ai log]', m));
  window.ai?.onError?.((e) => console.warn('[ai error]', e));
  window.ai?.onUpdate?.((p) => console.log('[ai update]', p));

  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    if (transcriptionState.isRecording) {
      stopRecording();
    }
    if (window.electronAPI) {
      window.electronAPI.removeTranscriptionListeners();
    }
  });

  // Add development shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.key === 'D') {
      console.log('Development mode active');
    }
  });
}

// Wait for DOM to be loaded before initializing
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initialize);
} else {
  // DOM already loaded
  initialize();
}

// Export for any external access needs
export { initialize };
