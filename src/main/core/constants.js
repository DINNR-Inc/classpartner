// src/main/core/constants.js
// Application constants

const path = require('node:path');
const { app } = require('electron');

// Environment
const isDev = !app.isPackaged;

// Paths
const PRELOAD = path.join(__dirname, '..', '..', 'preload.js');

// Store keys
const MODEL_CONTEXT_KEY = 'modelContext';
const AUDIO_MODE_KEY = 'audioMode';
const SELECTED_MICROPHONE_KEY = 'selectedMicrophoneId';

// Audio capture modes
const AudioCaptureMode = {
  SYSTEM: 'system',      // System audio (loopback) - for online lectures
  MICROPHONE: 'microphone' // Microphone input - for in-person lectures
};

module.exports = {
  isDev,
  PRELOAD,
  MODEL_CONTEXT_KEY,
  AUDIO_MODE_KEY,
  SELECTED_MICROPHONE_KEY,
  AudioCaptureMode,
};
