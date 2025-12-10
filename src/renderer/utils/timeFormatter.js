// src/renderer/utils/timeFormatter.js

/**
 * Format relative timestamp in HH:MM:SS or MM:SS format
 * @param {number} ms - Milliseconds
 * @param {number} sessionStart - Session start time for relative calculation
 * @returns {string} Formatted time string
 */
export function formatRelativeTimestamp(ms, sessionStart) {
  const base = typeof sessionStart === 'number' ? sessionStart : 0;
  const relative = Math.max(0, Math.round(ms - base));
  const totalSeconds = Math.floor(relative / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Format clock time from milliseconds
 * @param {number} ms - Milliseconds
 * @returns {string} Formatted time string
 */
export function formatClock(ms) {
  return formatRelativeTimestamp(ms, 0);
}
