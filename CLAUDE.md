# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

ClassPartner is an Electron-based desktop application that provides real-time AI-powered transcription and Q&A for classrooms and meetings. It combines a **frameless overlay window** for live transcription with a **Next.js dashboard** for session management, analytics, and class materials.

### Core Capabilities
- Real-time speech-to-text via Deepgram Nova-2 API
- AI-powered Q&A using Retrieval-Augmented Generation (RAG)
- Local embeddings (Xenova) for fast semantic search
- Hybrid LLM routing (OpenAI primary, OpenRouter backup)
- Dual audio modes: microphone input or system audio loopback
- Session management with SQLite storage
- Document analysis for course materials (PDFs)
- Clerk authentication for multi-user support

## Development Commands

### Running the Application

**Development mode (full stack):**
```bash
npm run desktop:dev
```
This runs:
- Next.js dashboard on `http://localhost:3001`
- Vite overlay dev server on `http://localhost:5174`
- Electron main process with hot reload

**Overlay only:**
```bash
npm run overlay:dev
```

**Dashboard only:**
```bash
npm --prefix apps/dashboard run dev
```

**Production build:**
```bash
npm run desktop:make
```

**Windows build (from macOS/Linux):**
```bash
npm run desktop:make:win
```

### Testing

There are no automated tests. Manual testing instructions are in `TESTING_INSTRUCTIONS.md` for audio mode testing.

### Linting

**Dashboard (Next.js):**
```bash
npm --prefix apps/dashboard run lint
```

**Overlay (Vite/React):**
```bash
npm --prefix apps/overlay run lint
```

Note: The root `npm run lint` currently does nothing.

## Architecture

### Three-Process Model

1. **Main Process** (`src/main/`) - Electron main process
   - Window management (dashboard + overlay)
   - IPC coordination (30+ handlers)
   - Service initialization (Deepgram, AI pipeline, storage)
   - Custom `app://` protocol handler

2. **Dashboard (Renderer)** (`apps/dashboard/src/`) - Next.js 15 + React 19
   - Session history and analytics
   - Class management and materials upload
   - Settings and configuration UI
   - Clerk authentication
   - Runs on port 3001 in dev mode

3. **Overlay (Renderer)** (`apps/overlay/src/`) - Vite + React
   - Frameless, transparent window
   - Live transcript display
   - AI chat interface
   - Resizable panels
   - Runs on port 5174 in dev mode

### Main Process Structure

The main process was refactored from a 1496-line monolith into 28 focused modules:

```
src/main/
├── core/                  # Environment, constants, global state
├── windows/               # Dashboard and overlay window creation
├── services/              # Deepgram, AI pipeline, storage, proxy server
├── ipc/                   # 30+ IPC handlers organized by domain
│   ├── windowHandlers.js
│   ├── transcriptionHandlers.js
│   ├── aiHandlers.js
│   ├── classHandlers.js
│   └── ...
├── utils/                 # Messaging, text processing, formatting
├── protocol/              # Custom app:// protocol
└── lifecycle/             # App ready, shutdown, shortcuts
```

**Key entry point:** `src/index.js` imports `src/main/index.js` which coordinates initialization.

### AI Pipeline Architecture

The AI system runs in a **worker thread** to avoid blocking the main process:

```
src/services/ai/
├── pipeline.js            # Main-process wrapper (EventEmitter)
├── aiWorker.js            # Worker thread (summaries, Q&A, embeddings)
└── providers/
    └── providerFactory.js # OpenAI, OpenRouter, Xenova providers
```

**Data flow:**
1. Deepgram sends final transcript segments to main process
2. Main process enqueues segments to AI worker via `pipeline.enqueueSegment()`
3. Worker generates embeddings, stores in vector index
4. Periodically generates summaries/keywords/action items
5. On Q&A query, retrieves relevant segments and generates answer

**RAG System:**
- Hybrid search: semantic (embeddings) + keyword (BM25)
- Query expansion and cross-encoder re-ranking
- Production-tested for 6+ hour lectures (50k segments)
- Full details in `docs/RAG_ARCHITECTURE.md`

### Storage Layer

**SQLite database** (`src/services/transcriptStorage/`):
```
repositories/
├── SessionRepository.js           # Recording sessions
├── TranscriptionSegmentRepository.js  # Individual transcript segments
├── ClassRepository.js             # Classes/courses
├── TranscriptionRecordRepository.js   # Saved transcription records
├── QAInteractionRepository.js     # Q&A history
└── ClassContextChunkRepository.js # Document chunks for RAG
```

All DB operations use `better-sqlite3` with transactions for consistency.

### Audio Processing

**Two audio modes:**

1. **Microphone mode** - Direct microphone capture via Web Audio API
2. **System audio mode** - Screen share with audio track (for capturing YouTube, Zoom, etc.)

Audio pipeline:
- AudioWorklet (`audio-processor.js`) converts Float32 to Int16 PCM
- Optimized for low latency: 1024-sample buffers (64ms at 16kHz)
- Deepgram WebSocket connection in `src/services/deepgram.js`
- Service managed via `src/services/audio.js`

**Important:** File naming is case-sensitive - it's `deepGram.js` not `deepgram.js` in some contexts.

## Key Technologies

- **Electron 38.0.0** - Desktop app framework
- **Next.js 15.5.4** - Dashboard UI (App Router, Turbopack)
- **React 19** - UI components
- **Vite 5** - Overlay bundler
- **@deepgram/sdk** - Real-time transcription
- **@xenova/transformers** - Local embeddings (all-MiniLM-L6-v2)
- **better-sqlite3** - Local database
- **@clerk/nextjs** - Authentication
- **Radix UI** - Component primitives
- **Tailwind CSS 4** - Styling
- **ai SDK** (Vercel AI SDK) - LLM streaming
- **docx, jspdf** - Document export
- **electron-store** - Settings persistence

## Configuration

### Environment Variables

Required in `.env` (see `.env.example`):
```bash
# Deepgram (required)
DEEPGRAM_API_KEY=dg_...

# AI Provider (optional but recommended)
AI_PROVIDER=hybrid-openai  # or 'openai', 'ollama', etc.
OPENAI_API_KEY=sk_...
OPENROUTER_API_KEY=sk-or_...
OPENROUTER_MODEL=meta/llama-3.1-8b-instruct

# AI Tuning
AI_MIN_SUMMARIZE_EVERY_MS=12000
AI_SUMMARY_WINDOW_MS=60000
```

**Note:** App must be restarted after editing `.env` in production builds.

### Electron Forge

Build configuration in `forge.config.js`:
- **Makers:** Squirrel (Windows), ZIP (macOS), DEB/RPM (Linux)
- **ASAR:** Enabled with integrity validation
- **Extra resources:** `.env` file bundled with app

### Custom Protocol

The app uses a custom `app://` protocol to serve dashboard files in production:
- Implemented in `src/main/protocol/customProtocol.js`
- Maps `app://dashboard/` to built Next.js output in `apps/dashboard/out/`
- Required for security and compatibility

## Analytics

PostHog analytics is integrated for product insights:

- **User Identification:** Automatic via Clerk integration when users sign in
- **Event Tracking:** Key user actions tracked (transcription lifecycle, class management, exports)
- **Event Definitions:** See `apps/dashboard/src/lib/analytics/events.ts` for all tracked events
- **Adding Events:** Import `trackEvent` from `@/lib/analytics/tracker` and call with event name and properties
- **Documentation:** See `docs/ANALYTICS.md` for full implementation details and best practices

**Environment Variables:**
- `NEXT_PUBLIC_POSTHOG_KEY` - PostHog API key (get from https://app.posthog.com)
- `NEXT_PUBLIC_POSTHOG_HOST` - PostHog host URL (default: https://us.i.posthog.com)

**Tracked Events:**
- Transcription: `transcription_started`, `transcription_exported` (DOCX/PDF)
- Classes: `class_created`, `class_updated`, `class_deleted`, `class_archived`, `class_restored`
- Automatic: pageviews, user identification, page leave events

**Privacy:** Only necessary data tracked (user ID, event context). No sensitive data (passwords, API keys, transcript content).

## Development Workflow

### Making Changes to Dashboard

1. Edit files in `apps/dashboard/src/`
2. Changes auto-reload via Turbopack in dev mode
3. IPC communication with main process via window.ipc

### Making Changes to Overlay

1. Edit files in `apps/overlay/src/`
2. Changes auto-reload via Vite HMR
3. IPC communication via window.electronAPI

### Adding IPC Handlers

1. Create or edit handler in `src/main/ipc/`
2. Register in `src/main/ipc/index.js`
3. Handler is auto-exposed to renderers via preload scripts

### Modifying AI Pipeline

- Edit `src/services/ai/aiWorker.js` for worker logic
- Edit `src/services/ai/pipeline.js` for main-process interface
- Message protocol: `{ type: string, payload: any }`

### Database Schema Changes

1. Edit repository in `src/services/transcriptStorage/repositories/`
2. Schema is created in `src/services/transcriptStorage/core/schema.js`
3. No migrations - schema created on first run

## IPC Communication

### Dashboard IPC (`window.ipc`)

Exposed via preload script, available handlers include:
- `transcription:start/stop/toggle`
- `transcription:export` (DOCX, PDF)
- `session:create/list/get/delete`
- `class:create/update/delete/list`
- `ai:ask` (Q&A query)
- `settings:get/set`
- `window:close/minimize/maximize`

### Overlay IPC (`window.electronAPI`)

Similar interface, focused on overlay-specific needs:
- `getTranscript` - Fetch current transcript
- `askAI` - Streaming Q&A
- `clearChat` - Reset AI context
- `onTranscript/onAI/onError` - Event listeners

## Important Notes

### File Naming

**Case sensitivity matters:**
- Main Deepgram service: `src/services/deepgram.js` (lowercase 'g')
- But referenced in some contexts as `deepGram.js`
- Always verify actual filename with `ls -la`

### Worker Threads

- AI worker runs in Node.js worker thread (not browser)
- Cannot use browser APIs
- Communicate via postMessage only
- Termination via `worker.terminate()` on app shutdown

### Screen Sharing Limitations

When using system audio mode:
- Browser always shows screen picker (Chrome security)
- User must check "Share audio" every time
- Video track is immediately stopped (audio-only capture)

### Rate Limiting

AI pipeline handles OpenAI rate limits automatically:
- On 429/5xx errors, switches to OpenRouter backup
- "Sticky cooldown" - waits 5 minutes before retrying OpenAI
- Logs all provider switches for debugging

### Hot Reload

- Main process: Uses `electron-reloader` in dev mode
- Dashboard: Turbopack hot reload
- Overlay: Vite HMR
- Changes to `.env` require full app restart

## Common Patterns

### Adding a New IPC Handler

```javascript
// In src/main/ipc/myHandlers.js
const { ipcMain } = require('electron');

function registerMyHandlers() {
  ipcMain.handle('my:action', async (event, arg) => {
    // Handle the action
    return result;
  });
}

module.exports = { registerMyHandlers };

// In src/main/ipc/index.js
const { registerMyHandlers } = require('./myHandlers');

function registerAllHandlers() {
  // ... other handlers
  registerMyHandlers();
}
```

### Querying the AI

```javascript
// From renderer (dashboard or overlay)
const result = await window.ipc.invoke('ai:ask', {
  query: 'What did they say about neural networks?',
  k: 6  // number of segments to retrieve
});

console.log(result.answer);
console.log(result.sources);  // Array of { text, startMs, endMs }
```

### Accessing Storage

```javascript
// In main process
const { getTranscriptStorage } = require('./services/storageService');
const storage = getTranscriptStorage();

const session = storage.createSession({
  title: 'Lecture 1',
  classId: 123,
  startTime: Date.now()
});

storage.addSegment(session.id, {
  text: 'Hello world',
  startMs: 0,
  endMs: 1000
});
```

## Debugging

### Opening DevTools

- Dashboard: Automatically opens in dev mode
- Overlay: Toggle via keyboard shortcut or menu

### Console Logs

**Main process logs:**
- Appear in terminal running `npm run desktop:dev`
- Prefix format: `[COMPONENT]` or `[ServiceName]`

**Renderer logs:**
- Appear in respective DevTools console
- Dashboard: Check Next.js server logs AND browser console
- Overlay: Check Vite terminal AND DevTools

### Common Log Prefixes

- `[AI WORKER]` - AI worker thread events
- `[DG final]` - Deepgram final transcripts
- `[Recording]` - Transcription lifecycle
- `[AudioService]` - Audio capture events
- `[RAG]` - RAG system operations

## Build and Distribution

### macOS

```bash
npm run desktop:make
# Output: out/make/zip/darwin/arm64/classpartner-darwin-arm64-0.1.0.zip
```

### Windows

```bash
npm run desktop:make:win
# Output: out/make/squirrel.windows/x64/classroom_assistant-0.1.0 Setup.exe
```

**Note:** Windows builds from non-Windows require Wine.

### Building Dashboard for Production

The dashboard Next.js app is built and bundled into the Electron app:
```bash
npm run build:web  # Builds apps/dashboard to apps/dashboard/out/
```

This happens automatically in `npm run desktop:make`.
