// src/index.js
//
// This file maintains backward compatibility by importing the refactored implementation
// The actual implementation has been split into multiple modules for better maintainability
//
// Original file: 1496 lines of monolithic code
// Refactored to: 28 focused modules across 7 directories
//
// Structure:
// - main/
//   - core/                      - Core state, configuration, environment
//     - environment.js           # Environment variable loading
//     - constants.js             # Application constants
//     - state.js                 # Global application state
//   - windows/                   - Window management
//     - dashboard.js             # Dashboard window (Next.js UI)
//     - overlay.js               # Overlay window (frameless widget)
//     - transparency.js          # Transparency/opacity utilities
//   - services/                  - External services initialization
//     - deepgramService.js       # Deepgram transcription service
//     - aiPipelineService.js     # AI Pipeline & worker message handlers
//     - storageService.js        # TranscriptStorage initialization
//     - proxyServerService.js    # Proxy server management
//     - docAnalysisService.js    # Document analysis provider
//   - utils/                     - Utilities
//     - messaging.js             # Inter-process communication utilities
//     - textProcessing.js        # Text normalization, chunking, sentences
//     - idGenerators.js          # ID and hash generation
//     - formatting.js            # Data formatting
//     - aiPersistence.js         # AI analysis persistence
//   - ipc/                       - IPC handlers (30+ handlers organized by domain)
//     - windowHandlers.js        # Window controls (close, minimize, etc.)
//     - settingsHandlers.js      # Settings and version
//     - transcriptionHandlers.js # Transcription lifecycle
//     - aiHandlers.js            # AI operations
//     - transcriptHandlers.js    # Transcript export and retrieval
//     - sessionHandlers.js       # Session management
//     - classHandlers.js         # Class CRUD operations
//     - transcriptionRecordHandlers.js  # Transcription record CRUD
//     - qaHandlers.js            # Q&A interactions
//     - modelContextHandlers.js  # Model context settings
//     - classContextHandlers.js  # Class context ingestion & search
//     - index.js                 # IPC coordinator
//   - protocol/                  - Custom protocol
//     - customProtocol.js        # Custom 'app://' protocol handler
//   - lifecycle/                 - App lifecycle
//     - appReady.js              # App ready initialization
//     - appShutdown.js           # App shutdown cleanup
//     - shortcuts.js             # Global keyboard shortcuts
//   - index.js                   - Main coordinator (imported below)

require('./main/index.js');
