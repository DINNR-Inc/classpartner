// src/main/utils/idGenerators.js
// ID and hash generation utilities

const crypto = require('node:crypto');

/**
 * Generate a random segment ID
 * @returns {string} Segment ID
 */
function cryptoRandomId() {
  return 'seg_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/**
 * Generate a context source ID
 * @returns {string} Context source ID
 */
function generateContextSourceId() {
  return `ctxsrc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
}

/**
 * Generate SHA256 hash of text
 * @param {string} text - Text to hash
 * @returns {string} Hex-encoded hash
 */
function hashText(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

module.exports = {
  cryptoRandomId,
  generateContextSourceId,
  hashText,
};
