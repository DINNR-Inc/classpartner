// src/main/utils/formatting.js
// Data formatting utilities

/**
 * Format action item for display
 * @param {string|Object} item - Action item (string or object with title, owner, due)
 * @returns {string} Formatted action item text
 */
function formatActionItemPayload(item) {
  if (!item) return '';
  if (typeof item === 'string') {
    return item.trim();
  }
  if (typeof item === 'object') {
    const parts = [];
    if (typeof item.title === 'string' && item.title.trim()) parts.push(item.title.trim());
    if (typeof item.owner === 'string' && item.owner.trim()) parts.push(`@${item.owner.trim()}`);
    if (typeof item.due === 'string' && item.due.trim()) parts.push(`(due ${item.due.trim()})`);
    if (parts.length) return parts.join(' ');
  }
  return '';
}

module.exports = { formatActionItemPayload };
