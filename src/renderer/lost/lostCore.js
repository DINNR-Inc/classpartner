// src/renderer/lost/lostCore.js
// Core Lost Recap functionality - triggers, queuing, and coordination
// This file is extracted from renderer.js lines 1258-1440

import { lostState, LOST_LIMITS } from '../core/state.js';
import { showNotification } from '../ui/notifications.js';
import { renderLostTimeline, renderLostRecapCards, updateLostStatus, updateLostButtonState } from './lostUI.js';
import { runLostRecap } from './lostRecap.js';

export { lostState };

export function onSessionStarted(sessionId) {
  if (lostState.sessionId && lostState.sessionId !== sessionId) {
    lostState.markers = [];
    lostState.queue = [];
    lostState.processing = false;
    lostState.lastTriggerAt = 0;
    renderLostTimeline();
    renderLostRecapCards();
  }
  lostState.sessionId = sessionId;
  lostState.startedAt = Date.now();
  lostState.classId = null;
  lostState.recordId = null;
  updateLostButtonState(Boolean(sessionId));
}

export async function syncLostSessionState() {
  if (!window.transcriptStorage?.getCurrentSession) return;
  try {
    const snapshot = await window.transcriptStorage.getCurrentSession();
    if (!snapshot || !snapshot.sessionId) {
      lostState.sessionId = null;
      lostState.classId = null;
      lostState.recordId = null;
      updateLostButtonState(false);
      return;
    }
    lostState.sessionId = snapshot.sessionId;
    if (snapshot.classId !== undefined) lostState.classId = snapshot.classId;
    if (snapshot.recordId !== undefined) lostState.recordId = snapshot.recordId;
    if (snapshot.startedAt) lostState.startedAt = snapshot.startedAt;
    updateLostButtonState(true);
  } catch (error) {
    console.warn('[LostRecap] Failed to sync session', error);
  }
}

async function ensureLostSessionSnapshot() {
  if (!window.transcriptStorage?.getCurrentSession) return;
  try {
    const snapshot = await window.transcriptStorage.getCurrentSession();
    if (!snapshot) return;
    if (snapshot.sessionId) lostState.sessionId = snapshot.sessionId;
    if (snapshot.classId !== undefined) lostState.classId = snapshot.classId;
    if (snapshot.recordId !== undefined) lostState.recordId = snapshot.recordId;
    if (snapshot.startedAt) lostState.startedAt = snapshot.startedAt;
  } catch (error) {
    console.warn('[LostRecap] Failed to refresh session snapshot', error);
  }
}

export async function triggerLostMoment(source = 'button') {
  await ensureLostSessionSnapshot();
  const sessionId = lostState.sessionId;
  if (!sessionId) {
    showNotification('Start recording to drop a lost marker.');
    return;
  }

  const now = Date.now();
  if (lostState.lastTriggerAt && now - lostState.lastTriggerAt < LOST_LIMITS.minGapMs) {
    const wait = Math.ceil((LOST_LIMITS.minGapMs - (now - lostState.lastTriggerAt)) / 1000);
    showNotification(`Hang on ${wait}s before the next marker.`);
    return;
  }

  const elapsed = lostState.startedAt ? now - lostState.startedAt : null;
  if (!elapsed || elapsed < LOST_LIMITS.minElapsedMs) {
    showNotification('Need a little more context before I can recap (≈90s).');
    return;
  }

  const marker = {
    id: `lost_${now}`,
    sessionId,
    classId: lostState.classId || null,
    recordId: lostState.recordId || null,
    markerMs: elapsed,
    absoluteMs: lostState.startedAt ? lostState.startedAt + elapsed : now,
    flaggedAt: now,
    status: 'queued',
    cutoffMs: lostState.startedAt ? lostState.startedAt + elapsed : now,
    structured: null,
    summary: null,
    error: null,
    excerpt: null,
  };

  lostState.lastTriggerAt = now;
  lostState.markers.push(marker);
  renderLostTimeline();
  renderLostRecapCards();
  enqueueLostRecap(marker.id);

  if (lostState.processing || lostState.queue.length > 1) {
    showNotification('Recap queued. Finishing prior request first.');
  } else {
    showNotification('Marker saved — generating recap…');
  }
}

function enqueueLostRecap(markerId) {
  lostState.queue.push(markerId);
  updateLostStatus();
  void processLostQueue();
}

async function processLostQueue() {
  if (lostState.processing) return;
  const nextId = lostState.queue.shift();
  if (!nextId) {
    lostState.processing = false;
    updateLostStatus();
    return;
  }
  const marker = lostState.markers.find((m) => m.id === nextId);
  if (!marker) {
    void processLostQueue();
    return;
  }

  lostState.processing = true;
  marker.status = 'pending';
  marker.error = null;
  updateLostStatus();
  renderLostTimeline();
  renderLostRecapCards();

  try {
    await runLostRecap(marker);
    marker.status = 'ready';
  } catch (error) {
    const message = error?.message || 'Failed to generate recap';
    marker.status = 'error';
    marker.error = message;
    console.warn('[LostRecap] Generation failed:', message);
  } finally {
    renderLostTimeline();
    renderLostRecapCards();
    lostState.processing = false;
    updateLostStatus();
    if (lostState.queue.length) {
      void processLostQueue();
    }
  }
}
