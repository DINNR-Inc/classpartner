// src/main/ipc/index.js
// IPC handlers coordinator

const { setupWindowHandlers } = require('./windowHandlers');
const { setupSettingsHandlers } = require('./settingsHandlers');
const { setupTranscriptionHandlers } = require('./transcriptionHandlers');
const { setupAiHandlers } = require('./aiHandlers');
const { setupTranscriptHandlers } = require('./transcriptHandlers');
const { setupSessionHandlers } = require('./sessionHandlers');
const { setupClassHandlers } = require('./classHandlers');
const { setupTranscriptionRecordHandlers } = require('./transcriptionRecordHandlers');
const { setupQaHandlers } = require('./qaHandlers');
const { setupModelContextHandlers } = require('./modelContextHandlers');
const { setupClassContextHandlers } = require('./classContextHandlers');
const { setupNotesHandlers } = require('./notesHandlers');

/**
 * Setup all IPC handlers
 */
function setupIpcHandlers() {
  setupWindowHandlers();
  setupSettingsHandlers();
  setupTranscriptionHandlers();
  setupAiHandlers();
  setupTranscriptHandlers();
  setupSessionHandlers();
  setupClassHandlers();
  setupTranscriptionRecordHandlers();
  setupQaHandlers();
  setupModelContextHandlers();
  setupClassContextHandlers();
  setupNotesHandlers();
}

module.exports = { setupIpcHandlers };
