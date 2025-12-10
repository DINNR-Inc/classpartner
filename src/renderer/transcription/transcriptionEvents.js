// src/renderer/transcription/transcriptionEvents.js

import { handleTranscriptionData } from './transcriptionUI.js';
import { updateConnectionStatus, updateConnectionQuality } from './transcriptionCore.js';
import { showError } from '../ui/notifications.js';

/**
 * Transcription event listeners and handlers
 */

/**
 * Setup transcription event listeners
 */
export function setupTranscriptionEventListeners() {
  if (!window.electronAPI) return;

  // Listen for transcription data
  window.electronAPI.onTranscriptionData((data) => {
    console.log('Received transcription data in renderer:', data);
    handleTranscriptionData(data);
  });

  // Listen for transcription status changes
  window.electronAPI.onTranscriptionStatus((status) => {
    updateConnectionStatus(status);
  });

  // Listen for transcription errors
  window.electronAPI.onTranscriptionError((error) => {
    showError(error.message);
  });

  // Listen for connection events
  window.electronAPI.onTranscriptionConnected(() => {
    updateConnectionStatus('connected');
  });

  window.electronAPI.onTranscriptionDisconnected(() => {
    updateConnectionStatus('disconnected');
  });

  // Listen for connection quality changes
  window.electronAPI.onConnectionQualityChange((qualityData) => {
    updateConnectionQuality(qualityData);
  });
}
