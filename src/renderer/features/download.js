// src/renderer/features/download.js
// Transcript download functionality
// Extracted from renderer.js lines 2188-2292

import { showNotification, showError } from '../ui/notifications.js';

/**
 * Download transcript in various formats
 * @param {string} currentSessionId - Current session ID
 */
export async function downloadTranscript(currentSessionId) {
  if (!currentSessionId) {
    showNotification('No session to download');
    return;
  }

  try {
    // Create a simple download menu
    const format = await promptFormatSelection();
    if (!format) return;

    const result = await window.transcriptStorage.exportTranscript(currentSessionId, format);

    if (!result.success) {
      showError(`Failed to export: ${result.error}`);
      return;
    }

    // Create a blob and download it
    let blob;
    if (result.isBinary) {
      // Handle binary data (DOCX) - convert array back to Uint8Array
      const uint8Array = new Uint8Array(result.content);
      blob = new Blob([uint8Array], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      });
    } else {
      // Handle text data (TXT, MD, JSON)
      const mimeType = format === 'json' ? 'application/json' : 'text/plain';
      blob = new Blob([result.content], { type: mimeType });
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.filename;
    a.click();
    URL.revokeObjectURL(url);

    showNotification(`Downloaded: ${result.filename}`);
  } catch (error) {
    console.error('Download failed:', error);
    showError(`Download failed: ${error.message}`);
  }
}

/**
 * Prompt user to select download format
 * @returns {Promise<string|null>} Selected format or null
 */
function promptFormatSelection() {
  return new Promise((resolve) => {
    // Create a simple modal
    const modal = document.createElement('div');
    modal.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: rgba(20, 20, 20, 0.95);
      backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      padding: 20px;
      z-index: 10000;
      min-width: 250px;
    `;

    modal.innerHTML = `
      <h3 style="margin: 0 0 15px 0; color: rgba(255, 255, 255, 0.9); font-size: 14px;">Download Format</h3>
      <button class="format-btn" data-format="docx" style="display: block; width: 100%; margin: 8px 0; padding: 10px; background: rgba(255, 255, 255, 0.1); border: 1px solid rgba(255, 255, 255, 0.2); color: white; border-radius: 4px; cursor: pointer; font-size: 12px;">
        Word Document (.docx)
      </button>
      <button class="format-btn" data-format="txt" style="display: block; width: 100%; margin: 8px 0; padding: 10px; background: rgba(255, 255, 255, 0.1); border: 1px solid rgba(255, 255, 255, 0.2); color: white; border-radius: 4px; cursor: pointer; font-size: 12px;">
        Plain Text (.txt)
      </button>
      <button class="format-btn" data-format="md" style="display: block; width: 100%; margin: 8px 0; padding: 10px; background: rgba(255, 255, 255, 0.1); border: 1px solid rgba(255, 255, 255, 0.2); color: white; border-radius: 4px; cursor: pointer; font-size: 12px;">
        Markdown (.md)
      </button>
      <button class="format-btn" data-format="json" style="display: block; width: 100%; margin: 8px 0; padding: 10px; background: rgba(255, 255, 255, 0.1); border: 1px solid rgba(255, 255, 255, 0.2); color: white; border-radius: 4px; cursor: pointer; font-size: 12px;">
        JSON (.json)
      </button>
      <button class="format-btn" data-format="cancel" style="display: block; width: 100%; margin: 15px 0 0 0; padding: 10px; background: rgba(255, 0, 0, 0.2); border: 1px solid rgba(255, 0, 0, 0.3); color: white; border-radius: 4px; cursor: pointer; font-size: 12px;">
        Cancel
      </button>
    `;

    document.body.appendChild(modal);

    modal.querySelectorAll('.format-btn').forEach(btn => {
      btn.addEventListener('mouseenter', () => {
        btn.style.background = 'rgba(255, 255, 255, 0.2)';
      });
      btn.addEventListener('mouseleave', () => {
        const format = btn.dataset.format;
        btn.style.background = format === 'cancel'
          ? 'rgba(255, 0, 0, 0.2)'
          : 'rgba(255, 255, 255, 0.1)';
      });
      btn.addEventListener('click', () => {
        const format = btn.dataset.format;
        document.body.removeChild(modal);
        resolve(format === 'cancel' ? null : format);
      });
    });
  });
}
