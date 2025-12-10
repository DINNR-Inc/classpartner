// src/renderer.js
//
// This file maintains backward compatibility by importing the refactored implementation
// The actual implementation has been split into multiple modules for better maintainability
//
// Structure:
// - renderer/
//   - core/                      - Core state and initialization
//     - state.js
//   - ui/                        - UI components
//     - appearance.js
//     - contextMenu.js
//     - windowControls.js
//     - notifications.js
//     - panels.js
//     - layout.js
//   - audio/                     - Audio capture and processing
//     - audioService.js
//     - micGain.js
//     - audioLevels.js
//   - transcription/             - Transcription functionality
//     - transcriptionCore.js
//     - transcriptionUI.js
//     - transcriptionEvents.js
//     - transcriptControls.js
//   - ai/                        - AI processing
//     - aiProcessing.js
//     - qaBox.js
//   - lost/                      - Lost Recap feature
//     - lostCore.js
//     - lostRecap.js
//     - lostUI.js
//     - lostPrompts.js
//     - lostContext.js
//   - features/                  - Additional features
//     - download.js
//     - resize.js
//     - keyboardShortcuts.js
//   - utils/                     - Shared utilities
//     - debounce.js
//     - timeFormatter.js
//     - htmlEscape.js
//   - index.js                   - Main coordinator (imported below)

import './renderer/index.js';
