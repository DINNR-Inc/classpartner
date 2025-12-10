// src/renderer/lost/lostUI.js
// Lost Recap UI rendering - timeline, cards, status
// Extracted from renderer.js lines 1709-1989

import { lostState, lostUIRefs } from '../core/state.js';
import { formatClock } from '../utils/timeFormatter.js';
import { showNotification } from '../ui/notifications.js';
import { syncLostSessionState, triggerLostMoment } from './lostCore.js';
import { loadClassesOnce } from './lostContext.js';

/**
 * Initialize Lost Recap UI
 */
export async function initializeLostRecapUI() {
  lostUIRefs.buttonEl = document.getElementById('lost-btn');
  lostUIRefs.timelineEl = document.getElementById('lost-timeline');
  lostUIRefs.recapListEl = document.getElementById('lost-recap-list');
  lostUIRefs.statusEl = document.getElementById('lost-status-pill');

  if (lostUIRefs.buttonEl) {
    lostUIRefs.buttonEl.addEventListener('click', () => {
      triggerLostMoment('button');
      // Auto-expand lost panel when triggered
      const lostPanel = document.getElementById('lost-panel');
      if (lostPanel && !lostPanel.classList.contains('expanded')) {
        lostPanel.classList.add('expanded');
        lostPanel.classList.add('visible');
        lostPanel.style.display = 'block';
      }
    });
    const shortcutLabel = lostUIRefs.buttonEl.querySelector('.lost-trigger-shortcut');
    if (shortcutLabel) {
      const isMac = navigator.userAgent.includes('Mac');
      shortcutLabel.textContent = isMac ? '⌘L' : 'Ctrl+L';
    }
  }
  updateLostButtonState(false);
  updateLostStatus();
  renderLostTimeline();
  renderLostRecapCards();
  void loadClassesOnce();
  await syncLostSessionState();
}

/**
 * Update Lost button enabled/disabled state
 * @param {boolean} enabled - Whether button should be enabled
 */
export function updateLostButtonState(enabled) {
  if (!lostUIRefs.buttonEl) return;
  lostUIRefs.buttonEl.disabled = !enabled;
  lostUIRefs.buttonEl.setAttribute('aria-disabled', String(!enabled));
}

/**
 * Render Lost timeline
 */
export function renderLostTimeline() {
  if (!lostUIRefs.timelineEl) return;
  lostUIRefs.timelineEl.innerHTML = '';

  if (!lostState.markers.length) {
    const empty = document.createElement('div');
    empty.className = 'lost-timeline-empty';
    empty.textContent = 'Lost markers will appear here.';
    lostUIRefs.timelineEl.appendChild(empty);
    return;
  }

  lostState.markers
    .slice()
    .sort((a, b) => a.markerMs - b.markerMs)
    .forEach((marker) => {
      const chip = createLostChip(marker);
      lostUIRefs.timelineEl.appendChild(chip);
    });
}

/**
 * Create Lost chip element
 * @param {Object} marker - Lost marker
 * @returns {HTMLElement} Chip element
 */
function createLostChip(marker) {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = `lost-chip ${marker.status || ''}`.trim();
  chip.dataset.id = marker.id;
  chip.innerHTML = `<span class="lost-chip-dot"></span>${formatClock(marker.markerMs)}`;
  chip.addEventListener('click', () => focusLostCard(marker.id));
  return chip;
}

/**
 * Focus a Lost card by ID
 * @param {string} markerId - Marker ID
 */
function focusLostCard(markerId) {
  const marker = lostState.markers.find((m) => m.id === markerId);
  if (!marker) return;
  marker.dismissed = false;
  renderLostRecapCards();
  requestAnimationFrame(() => {
    const card = lostUIRefs.recapListEl?.querySelector(`[data-marker="${markerId}"]`);
    if (card?.scrollIntoView) {
      card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
}

/**
 * Render Lost Recap cards
 */
export function renderLostRecapCards() {
  if (!lostUIRefs.recapListEl) return;
  lostUIRefs.recapListEl.innerHTML = '';

  const visibleMarkers = lostState.markers.filter((marker) => !marker.dismissed);
  if (!visibleMarkers.length) {
    const empty = document.createElement('div');
    empty.className = 'lost-empty-state';
    empty.textContent = 'Tap "I\'m lost" when the lecture drifts — we\'ll build a recap without stopping.';
    lostUIRefs.recapListEl.appendChild(empty);

    // Hide lost panel when empty
    const lostPanel = document.getElementById('lost-panel');
    if (lostPanel && lostPanel.classList.contains('expanded')) {
      lostPanel.classList.remove('expanded');
      lostPanel.classList.remove('visible');
      lostPanel.style.display = 'none';
    }
    return;
  }

  // Show lost panel when there are markers
  const lostPanel = document.getElementById('lost-panel');
  if (lostPanel && !lostPanel.classList.contains('expanded')) {
    lostPanel.classList.add('expanded');
    lostPanel.classList.add('visible');
    lostPanel.style.display = 'block';
  }

  visibleMarkers
    .slice()
    .sort((a, b) => a.markerMs - b.markerMs)
    .forEach((marker) => {
      lostUIRefs.recapListEl.appendChild(createLostCard(marker));
    });
}

/**
 * Create Lost card element
 * @param {Object} marker - Lost marker
 * @returns {HTMLElement} Card element
 */
function createLostCard(marker) {
  const card = document.createElement('div');
  card.className = `lost-recap-card ${marker.status || ''}`.trim();
  card.dataset.marker = marker.id;

  const header = document.createElement('div');
  header.className = 'lost-recap-header';

  const time = document.createElement('div');
  time.className = 'lost-recap-time';
  time.textContent = formatClock(marker.markerMs);

  const statusLabel = document.createElement('div');
  statusLabel.className = 'lost-recap-status';
  if (marker.status === 'pending') statusLabel.textContent = 'Generating recap…';
  else if (marker.status === 'error') {
    statusLabel.textContent = marker.error || 'Something went wrong';
    statusLabel.classList.add('error');
  } else {
    statusLabel.textContent = 'Ready';
  }

  header.appendChild(time);
  header.appendChild(statusLabel);
  card.appendChild(header);

  const body = document.createElement('div');
  body.className = 'lost-recap-body';

  if (marker.status === 'pending') {
    body.innerHTML = '<div>Gathering context and drafting a recap…</div>';
  } else if (marker.status === 'error') {
    body.innerHTML = `<div>${marker.error || 'Unable to generate recap.'}</div>`;
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'lost-action-btn';
    retryBtn.textContent = 'Retry';
    retryBtn.addEventListener('click', () => {
      marker.status = 'queued';
      marker.error = null;
      // enqueueLostRecap needs to be accessible
      renderLostRecapCards();
    });
    body.appendChild(retryBtn);
  } else if (marker.structured) {
    const summaryList = buildList(marker.structured.summary || marker.structured.bullets);
    if (summaryList) {
      const section = document.createElement('div');
      section.innerHTML = `<div class="lost-section-title">Recap</div>`;
      section.appendChild(summaryList);
      body.appendChild(section);
    }

    const prereqList = buildList(marker.structured.prerequisites);
    if (prereqList) {
      const section = document.createElement('div');
      section.innerHTML = `<div class="lost-section-title">Prerequisites</div>`;
      section.appendChild(prereqList);
      body.appendChild(section);
    }

    const stepsList = buildList(marker.structured.steps);
    if (stepsList) {
      const section = document.createElement('div');
      section.innerHTML = `<div class="lost-section-title">Step-by-step</div>`;
      section.appendChild(stepsList);
      body.appendChild(section);
    }

    if (marker.structured.workedExample) {
      const example = marker.structured.workedExample;
      const steps = buildList(example.steps);
      const section = document.createElement('div');
      section.innerHTML = `<div class="lost-section-title">Worked example${
        example.title ? ` — ${example.title}` : ''
      }</div>`;
      if (steps) section.appendChild(steps);
      if (example.answer) {
        const answerEl = document.createElement('div');
        answerEl.textContent = `➤ ${example.answer}`;
        section.appendChild(answerEl);
      }
      body.appendChild(section);
    }

    if (Array.isArray(marker.structured.selfCheck) && marker.structured.selfCheck.length) {
      const section = document.createElement('div');
      section.innerHTML = `<div class="lost-section-title">Self-check</div>`;
      marker.structured.selfCheck.forEach((item, idx) => {
        if (!item?.question) return;
        const details = document.createElement('details');
        details.className = 'lost-selfcheck';
        const summary = document.createElement('summary');
        summary.textContent = `${idx + 1}. ${item.question}`;
        const answer = document.createElement('p');
        answer.textContent = item.answer || 'Answer';
        details.appendChild(summary);
        details.appendChild(answer);
        section.appendChild(details);
      });
      body.appendChild(section);
    }
  } else {
    body.innerHTML = '<div class="lost-section-title">Recap saved.</div>';
  }

  card.appendChild(body);

  const actions = document.createElement('div');
  actions.className = 'lost-recap-actions';

  const jumpBtn = document.createElement('button');
  jumpBtn.type = 'button';
  jumpBtn.className = 'lost-action-btn primary';
  jumpBtn.textContent = `Jump to ${formatClock(marker.markerMs)}`;
  jumpBtn.addEventListener('click', () => jumpToMarker(marker));
  actions.appendChild(jumpBtn);

  const followBtn = document.createElement('button');
  followBtn.type = 'button';
  followBtn.className = 'lost-action-btn';
  followBtn.textContent = 'Ask follow-up';
  followBtn.addEventListener('click', () => prefillFollowUp(marker));
  actions.appendChild(followBtn);

  const pinBtn = document.createElement('button');
  pinBtn.type = 'button';
  pinBtn.className = 'lost-action-btn';
  pinBtn.textContent = marker.savedRecordId ? 'Pinned to notes' : 'Pin to notes';
  pinBtn.disabled = Boolean(marker.savedRecordId || marker.status !== 'ready');
  pinBtn.addEventListener('click', async () => {
    if (marker.savedRecordId || marker.status !== 'ready') return;
    marker.savedRecordId = `lostrecap_${marker.sessionId}_${Math.round(marker.markerMs)}`;
    pinBtn.textContent = 'Pinned to notes';
    pinBtn.disabled = true;
  });
  actions.appendChild(pinBtn);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'lost-action-btn danger';
  closeBtn.textContent = 'Close';
  closeBtn.addEventListener('click', () => {
    marker.dismissed = true;
    renderLostRecapCards();
  });
  actions.appendChild(closeBtn);

  card.appendChild(actions);
  return card;
}

/**
 * Build list element from items
 * @param {Array} items - List items
 * @returns {HTMLElement|null} List element or null
 */
function buildList(items) {
  if (!Array.isArray(items) || !items.length) return null;
  const list = document.createElement('ul');
  list.className = 'lost-list';
  items.forEach((item) => {
    if (!item) return;
    const li = document.createElement('li');
    li.textContent = typeof item === 'string' ? item : JSON.stringify(item);
    list.appendChild(li);
  });
  return list;
}

/**
 * Update Lost status indicator
 */
export function updateLostStatus() {
  if (!lostUIRefs.statusEl) return;
  if (lostState.processing) {
    lostUIRefs.statusEl.textContent = 'Generating…';
    lostUIRefs.statusEl.classList.add('busy');
  } else if (lostState.queue.length) {
    lostUIRefs.statusEl.textContent = 'Queued';
    lostUIRefs.statusEl.classList.add('busy');
  } else {
    lostUIRefs.statusEl.textContent = 'Ready';
    lostUIRefs.statusEl.classList.remove('busy');
  }
}

/**
 * Jump to marker position
 * @param {Object} marker - Lost marker
 */
function jumpToMarker(marker) {
  if (!marker) return;
  window.bus?.jumpTo?.({ startMs: marker.markerMs, sessionId: marker.sessionId });
  showNotification('Jumped to the marked moment');
}

/**
 * Prefill follow-up question
 * @param {Object} marker - Lost marker
 */
function prefillFollowUp(marker) {
  const input = document.getElementById('qa-input');
  if (!input) return;
  const summary = Array.isArray(marker?.structured?.summary)
    ? marker.structured.summary.join(' ')
    : '';
  input.value = summary
    ? `Can you clarify this part: ${summary.slice(0, 100)}?`
    : 'I have a follow-up question about the recap.';
  input.focus();
}
