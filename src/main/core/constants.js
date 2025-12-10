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

module.exports = {
  isDev,
  PRELOAD,
  MODEL_CONTEXT_KEY,
};
