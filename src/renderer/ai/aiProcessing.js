// src/renderer/ai/aiProcessing.js

/**
 * AI processing and status management
 */

/**
 * Initialize AI processing
 */
export function initializeAIProcessing() {
  const aiStatusDot = document.getElementById('ai-status-dot');
  const aiStatusText = document.getElementById('ai-status-text');
  const debugLog = document.getElementById('debug-log');

  // Debug logging function
  function addDebugEntry(message, type = 'info') {
    if (!debugLog) return;
    const entry = document.createElement('div');
    entry.className = `debug-entry ${type}`;
    entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    debugLog.appendChild(entry);
    debugLog.scrollTop = debugLog.scrollHeight;

    // Keep only last 50 entries
    while (debugLog.children.length > 50) {
      debugLog.removeChild(debugLog.firstChild);
    }
  }

  // Update AI status
  function updateAIStatus(status, message) {
    if (!aiStatusDot || !aiStatusText) return;
    aiStatusDot.className = `ai-status-dot ${status}`;
    aiStatusText.textContent = message;
  }

  // AI availability check
  if (window.ai && window.ai.availability) {
    window.ai.availability().then(result => {
      addDebugEntry(`AI configured: ${result.configured}, provider: ${result.provider}`, 'info');
      if (result.configured) {
        updateAIStatus('active', 'Ready');
        addDebugEntry('AI pipeline ready', 'success');
      } else {
        updateAIStatus('error', 'Not configured');
        addDebugEntry('AI not configured - check API keys', 'error');
      }
    }).catch(err => {
      addDebugEntry(`AI availability check failed: ${err.message}`, 'error');
      updateAIStatus('error', 'Error');
    });
  } else {
    addDebugEntry('AI API not available', 'error');
    updateAIStatus('error', 'Unavailable');
  }

  // AI event listeners
  if (window.ai) {
    // AI Update events (summaries, actions, keywords)
    window.ai.onUpdate((payload) => {
      addDebugEntry('AI update received', 'success');
      updateAIStatus('active', 'Processing complete');

      // Update summary
      const summaryEl = document.getElementById('ai-summary');
      if (payload.summary && summaryEl) {
        summaryEl.textContent = payload.summary;
        summaryEl.classList.remove('placeholder');
      }

      // Update actions
      const actionsEl = document.getElementById('ai-actions');
      if (payload.actions && actionsEl) {
        actionsEl.innerHTML = '';
        if (payload.actions.length > 0) {
          payload.actions.forEach(action => {
            const li = document.createElement('li');
            li.textContent = action.title;
            if (action.owner) li.textContent += ` — ${action.owner}`;
            if (action.due) li.textContent += ` (due ${action.due})`;
            actionsEl.appendChild(li);
          });
        } else {
          const li = document.createElement('li');
          li.className = 'placeholder';
          li.textContent = 'No action items detected';
          actionsEl.appendChild(li);
        }
      }

      // Update keywords
      const keywordsEl = document.getElementById('ai-keywords');
      if (payload.keywords && keywordsEl) {
        keywordsEl.innerHTML = '';
        if (payload.keywords.length > 0) {
          payload.keywords.forEach(keyword => {
            const span = document.createElement('span');
            span.className = 'keyword-chip';
            span.textContent = keyword;
            keywordsEl.appendChild(span);
          });
        } else {
          const span = document.createElement('span');
          span.className = 'keyword-chip placeholder';
          span.textContent = 'No keywords yet';
          keywordsEl.appendChild(span);
        }
      }

      addDebugEntry(`Summary: ${payload.summary?.substring(0, 50)}...`, 'info');
      addDebugEntry(`Actions: ${payload.actions?.length || 0}, Keywords: ${payload.keywords?.length || 0}`, 'info');
    });

    // AI Log events (debug information)
    window.ai.onLog((logData) => {
      addDebugEntry(logData.message || JSON.stringify(logData), 'info');

      if (logData.message?.includes('LLM primary=gemini')) {
        updateAIStatus('active', 'Gemini active');
      }
    });

    // AI Error events
    window.ai.onError((errorData) => {
      const errorMsg = errorData.message || JSON.stringify(errorData);
      addDebugEntry(`Error: ${errorMsg}`, 'error');
      updateAIStatus('error', 'Processing error');

      // Show error in summary if it's a critical error
      if (errorMsg.includes('API') || errorMsg.includes('key')) {
        const summaryEl = document.getElementById('ai-summary');
        if (summaryEl) {
          summaryEl.textContent = `API Error: ${errorMsg.substring(0, 100)}...`;
          summaryEl.style.color = 'rgba(239, 68, 68, 0.8)';
        }
      }
    });

    // Run initial self-test
    setTimeout(async () => {
      try {
        addDebugEntry('Running AI self-test...', 'info');
        updateAIStatus('processing', 'Testing...');

        const result = await window.ai.selftest();

        if (result.success) {
          addDebugEntry('Self-test passed!', 'success');
          updateAIStatus('active', 'Self-test passed');
        } else {
          addDebugEntry(`Self-test failed: ${result.error}`, 'error');
          updateAIStatus('error', 'Self-test failed');
        }
      } catch (err) {
        addDebugEntry(`Self-test error: ${err.message}`, 'error');
        updateAIStatus('error', 'Test error');
      }
    }, 2000);
  }

  // Listen for transcription events to update AI status
  if (window.transcription) {
    let lastTranscriptTime = 0;

    window.transcription.onData((data) => {
      if (data.is_final && data.text?.trim()) {
        lastTranscriptTime = Date.now();
        updateAIStatus('processing', 'Analyzing...');
        addDebugEntry(`Processing: "${data.text.substring(0, 30)}..."`, 'info');

        // Reset status after 15 seconds if no AI update
        setTimeout(() => {
          if (Date.now() - lastTranscriptTime > 14000) {
            const currentStatus = aiStatusDot?.className;
            if (currentStatus && currentStatus.includes('processing')) {
              updateAIStatus('active', 'Waiting...');
            }
          }
        }, 15000);
      }
    });
  }
}

/**
 * Setup AI update listener (for backward compatibility with existing renderer code)
 * @param {Function} callback - Callback function
 */
export function setupAIUpdateListener(callback) {
  if (window.ai && window.ai.onUpdate) {
    window.ai.onUpdate(callback);
  }
}
