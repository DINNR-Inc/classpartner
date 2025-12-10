// src/main/core/environment.js
// Environment variable loading

const path = require('node:path');
const dotenv = require('dotenv');

/**
 * Load .env from correct location (must be called after app is ready)
 * @param {Electron.App} app - Electron app instance
 */
function loadEnv(app) {
  if (app.isPackaged) {
    const envPath = path.join(process.resourcesPath, '.env');
    console.log('[ENV] Loading from production path:', envPath);
    const result = dotenv.config({ path: envPath });
    if (result.error) {
      console.error('[ENV] Failed to load .env:', result.error);
    } else {
      console.log('[ENV] Successfully loaded .env');
      console.log('[ENV] DEEPGRAM_API_KEY:', process.env.DEEPGRAM_API_KEY ? 'SET' : 'NOT SET');
    }
  } else {
    console.log('[ENV] Loading from project root (development)');
    dotenv.config();
    console.log('[ENV] DEEPGRAM_API_KEY:', process.env.DEEPGRAM_API_KEY ? 'SET' : 'NOT SET');
  }
}

module.exports = { loadEnv };
