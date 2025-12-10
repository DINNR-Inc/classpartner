// src/renderer/ui/notifications.js

/**
 * Notification and error display utilities
 */

/**
 * Show a temporary notification toast
 * @param {string} message - Message to display
 */
export function showNotification(message) {
  const notification = document.createElement('div');
  notification.textContent = message;
  notification.style.cssText = `
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: rgba(0, 0, 0, 0.9);
    color: white;
    padding: 8px 12px;
    border-radius: 4px;
    font-size: 11px;
    z-index: 1001;
    animation: fadeInOut 2s ease-in-out;
  `;

  const style = document.createElement('style');
  style.textContent = `
    @keyframes fadeInOut {
      0%, 100% { opacity: 0; }
      20%, 80% { opacity: 1; }
    }
  `;
  document.head.appendChild(style);
  document.body.appendChild(notification);

  setTimeout(() => {
    document.body.removeChild(notification);
    document.head.removeChild(style);
  }, 2000);
}

/**
 * Show an error message in the transcript area
 * @param {string} message - Error message
 */
export function showError(message) {
  const finalTextEl = document.getElementById('final-text');
  if (!finalTextEl) return;

  // Remove existing error messages
  const existingErrors = finalTextEl.querySelectorAll('.error-message');
  existingErrors.forEach(error => error.remove());

  // Create error message element
  const errorEl = document.createElement('div');
  errorEl.className = 'error-message';
  errorEl.innerHTML = `
    <div class="error-title">Error</div>
    <div class="error-details">${message}</div>
  `;

  finalTextEl.appendChild(errorEl);

  // Auto-remove error after 5 seconds
  setTimeout(() => {
    if (errorEl.parentNode) {
      errorEl.remove();
    }
  }, 5000);
}

/**
 * Hide all error messages
 */
export function hideError() {
  const finalTextEl = document.getElementById('final-text');
  if (!finalTextEl) return;
  const existingErrors = finalTextEl.querySelectorAll('.error-message');
  existingErrors.forEach(error => error.remove());
}

/**
 * Hide placeholder text in transcript
 */
export function hidePlaceholderText() {
  const placeholderEl = document.getElementById('placeholder-text');
  if (placeholderEl) {
    placeholderEl.style.display = 'none';
  }
}

/**
 * Show placeholder text in transcript
 */
export function showPlaceholderText() {
  const placeholderEl = document.getElementById('placeholder-text');
  if (placeholderEl) {
    placeholderEl.style.display = 'block';
  }
}
