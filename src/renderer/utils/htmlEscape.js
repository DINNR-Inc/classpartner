// src/renderer/utils/htmlEscape.js

/**
 * Escape HTML special characters to prevent XSS
 * @param {*} s - String to escape
 * @returns {string} Escaped string
 */
export function esc(s) {
  return String(s ?? '').replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
}
