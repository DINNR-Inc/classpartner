// src/services/transcriptStorage.js
//
// This file maintains backward compatibility by re-exporting the refactored implementation
// The actual implementation has been split into multiple modules for better maintainability
//
// Structure:
// - transcriptStorage/
//   - core/TranscriptDatabase.js       - Database initialization and schema
//   - repositories/                    - Data access layer
//     - SessionRepository.js
//     - SegmentRepository.js
//     - ClassRepository.js
//     - TranscriptionRepository.js
//     - QARepository.js
//     - ContextRepository.js
//   - services/                        - Business logic layer
//     - ExportService.js
//     - SearchService.js
//   - utils/                           - Shared utilities
//     - timeFormatter.js
//     - dataMappers.js
//   - index.js                         - Main facade (exported below)

module.exports = require('./transcriptStorage/index');
