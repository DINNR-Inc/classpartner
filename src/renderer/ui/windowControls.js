// src/renderer/ui/windowControls.js

import { showNotification } from './notifications.js';

/**
 * Window control buttons (close, minimize, maximize, record, etc.)
 */

let startRecordingCallback = null;
let stopRecordingCallback = null;
let downloadTranscriptCallback = null;
let isRecording = false;
let currentSessionId = null;

/**
 * Set recording callbacks
 * @param {Function} startFn - Start recording function
 * @param {Function} stopFn - Stop recording function
 */
export function setRecordingCallbacks(startFn, stopFn) {
  startRecordingCallback = startFn;
  stopRecordingCallback = stopFn;
}

/**
 * Set download callback
 * @param {Function} downloadFn - Download transcript function
 */
export function setDownloadCallback(downloadFn) {
  downloadTranscriptCallback = downloadFn;
}

/**
 * Update recording state
 * @param {boolean} recording - Whether recording is active
 */
export function setRecordingState(recording) {
  isRecording = recording;
}

/**
 * Update current session ID
 * @param {string|null} sessionId - Current session ID
 */
export function setCurrentSessionId(sessionId) {
  currentSessionId = sessionId;
  const downloadBtn = document.getElementById('download-btn');
  if (downloadBtn) {
    downloadBtn.classList.toggle('disabled', !sessionId);
    downloadBtn.disabled = !sessionId;
  }
}

/**
 * Initialize window control buttons
 */
export function initializeWindowControls() {
  // Close button
  const closeBtn = document.getElementById('close-btn');
  closeBtn?.addEventListener('click', async () => {
    await window.electronAPI.closeWindow();
  });

  // Minimize button
  const minimizeBtn = document.getElementById('minimize-btn');
  minimizeBtn?.addEventListener('click', async () => {
    await window.electronAPI.minimizeWindow();
  });

  // Maximize / restore button
  const maximizeBtn = document.getElementById('maximize-btn');
  if (maximizeBtn) {
    const syncMaximizeState = (isMaximized) => {
      maximizeBtn.dataset.state = isMaximized ? 'maximized' : 'restored';
    };

    maximizeBtn.addEventListener('click', async () => {
      const isMaximized = await window.electronAPI.toggleMaximizeWindow();
      syncMaximizeState(isMaximized);
    });

    window.electronAPI.isWindowMaximized().then(syncMaximizeState).catch(() => {});
    window.electronAPI.onWindowStateChange((state) => syncMaximizeState(Boolean(state)));
  }

  // Record button
  const recordBtn = document.getElementById('record-btn');
  recordBtn?.addEventListener('click', async () => {
    if (!isRecording && startRecordingCallback) {
      await startRecordingCallback();
    } else if (isRecording && stopRecordingCallback) {
      await stopRecordingCallback();
    }
  });
  if (recordBtn) {
    recordBtn.setAttribute('aria-pressed', isRecording ? 'true' : 'false');
  }

  // Settings button (placeholder for future)
  const settingsBtn = document.getElementById('settings-btn');
  settingsBtn?.addEventListener('click', () => {
    showNotification('Settings will be available in a future update');
  });

  // Download button
  const downloadBtn = document.getElementById('download-btn');
  if (downloadBtn) {
    downloadBtn.classList.toggle('disabled', !currentSessionId);
    downloadBtn.disabled = !currentSessionId;
    downloadBtn.addEventListener('click', async () => {
      if (downloadTranscriptCallback) {
        await downloadTranscriptCallback();
      }
    });
  }
}
