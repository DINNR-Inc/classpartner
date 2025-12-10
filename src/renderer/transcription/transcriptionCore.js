// src/renderer/transcription/transcriptionCore.js

import { transcriptionState } from '../core/state.js';
import { showError, hideError, hidePlaceholderText } from '../ui/notifications.js';
import { updateRecordingUI } from './transcriptionUI.js';
import { updateSegmentCounter } from './transcriptControls.js';
import { setRecordingState, setCurrentSessionId } from '../ui/windowControls.js';

/**
 * Core transcription logic - starting and stopping recording
 */

let onSessionStartedCallback = null;
let syncLostSessionStateCallback = null;

/**
 * Set callbacks
 * @param {Function} onSessionStarted - Callback when session starts
 * @param {Function} syncLostState - Callback to sync lost state
 */
export function setTranscriptionCallbacks(onSessionStarted, syncLostState) {
  onSessionStartedCallback = onSessionStarted;
  syncLostSessionStateCallback = syncLostState;
}

/**
 * Start recording
 */
export async function startRecording() {
  try {
    // Check microphone permission
    const hasPermission = await transcriptionState.audioService.requestMicrophonePermission();
    if (!hasPermission) {
      showError('Microphone permission denied. Please enable microphone access.');
      return;
    }

    // Start Deepgram transcription
    updateConnectionStatus('connecting');
    const result = await window.transcription.start();

    if (!result.success) {
      showError(result.error || 'Failed to start transcription');
      return;
    }

    // Store session ID
    transcriptionState.currentSessionId = result.sessionId;
    if (onSessionStartedCallback) {
      onSessionStartedCallback(result.sessionId);
    }
    if (syncLostSessionStateCallback) {
      await syncLostSessionStateCallback();
    }
    console.log('[RENDERER] Session started:', transcriptionState.currentSessionId);

    setCurrentSessionId(result.sessionId);

    // Start audio recording
    const audioStarted = await transcriptionState.audioService.startRecording();
    if (!audioStarted) {
      showError('Failed to start audio recording');
      await window.electronAPI.stopTranscription();
      return;
    }

    transcriptionState.isRecording = true;
    transcriptionState.totalSegmentCount = 0;
    setRecordingState(true);
    updateRecordingUI(true);
    updateSegmentCounter(0);
    hideError();
    hidePlaceholderText();

  } catch (error) {
    console.error('Failed to start recording:', error);
    showError(`Failed to start recording: ${error.message}`);
    updateRecordingUI(false);
    setRecordingState(false);
  }
}

/**
 * Stop recording
 */
export async function stopRecording() {
  try {
    transcriptionState.isRecording = false;
    setRecordingState(false);
    updateRecordingUI(false);

    // Stop audio recording
    if (transcriptionState.audioService) {
      transcriptionState.audioService.stopRecording();
    }

    // Stop Deepgram transcription
    const result = await window.electronAPI.stopTranscription();
    updateConnectionStatus('disconnected');

    // Log session end
    if (result.success && result.sessionId) {
      console.log('[RENDERER] Session ended:', result.sessionId, result.stats);
      // showNotification is imported from notifications but we'll use it via the module that imports this
    }
    if (syncLostSessionStateCallback) {
      await syncLostSessionStateCallback();
    }

    if (transcriptionState.currentSessionId) {
      setCurrentSessionId(transcriptionState.currentSessionId);
    }

  } catch (error) {
    console.error('Failed to stop recording:', error);
    showError(`Failed to stop recording: ${error.message}`);
  }
}

/**
 * Update connection status
 * @param {string} status - Connection status
 */
export function updateConnectionStatus(status) {
  const statusContainer = document.getElementById('connection-status');
  const statusDot = document.getElementById('status-dot');
  const statusText = document.getElementById('status-text');

  if (!statusContainer || !statusDot || !statusText) return;

  statusContainer.classList.remove('connected', 'warning');
  statusDot.className = 'status-dot';

  switch (status) {
    case 'connected':
      statusContainer.classList.add('connected');
      statusText.textContent = 'Connected';
      break;
    case 'connecting':
    case 'reconnecting':
      statusText.textContent = 'Connecting...';
      break;
    case 'error':
      statusContainer.classList.remove('connected', 'warning');
      statusText.textContent = 'Connection error';
      break;
    case 'disconnected':
    default:
      statusText.textContent = 'Disconnected';
      break;
  }
}

/**
 * Update connection quality based on latency measurements
 * @param {Object} qualityData - Quality data object
 */
export function updateConnectionQuality(qualityData) {
  const statusContainer = document.getElementById('connection-status');
  const statusText = document.getElementById('status-text');

  if (!statusContainer || !statusText || !qualityData) return;

  const latencyText = qualityData.latency ? ` (${Math.round(qualityData.latency)}ms)` : '';
  statusContainer.classList.remove('connected', 'warning');

  switch (qualityData.quality) {
    case 'good':
      statusContainer.classList.add('connected');
      statusText.textContent = `Connected${latencyText}`;
      break;
    case 'fair':
      statusContainer.classList.add('connected');
      statusText.textContent = `Stable${latencyText}`;
      break;
    case 'poor':
      statusContainer.classList.add('warning');
      statusText.textContent = `Slow${latencyText}`;
      break;
    default:
      break;
  }
}
