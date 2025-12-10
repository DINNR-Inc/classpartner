// src/renderer/lost/lostContext.js
// Lost Recap context fetching
// Extracted from renderer.js lines 1544-1616

import { lostState, LOST_LIMITS } from '../core/state.js';

/**
 * Fetch course context for Lost Recap
 * @param {string|null} classId - Class identifier
 * @returns {Object} Context information
 */
export async function fetchCourseContext(classId) {
  const context = {
    globalGuidelines: '',
    classGuidelines: '',
    classSnippets: [],
    globalSnippets: [],
  };

  try {
    const modelContext = await window.modelContext?.get?.();
    const settings = modelContext?.settings;
    if (settings) {
      context.globalGuidelines = settings.globalGuidelines || '';
      if (classId && settings.classContexts && settings.classContexts[classId]) {
        context.classGuidelines = settings.classContexts[classId];
      }
    }
  } catch (error) {
    console.warn('[LostRecap] Failed to load model context', error);
  }

  if (classId) {
    try {
      const primer = await window.api?.invoke?.('class-context:primer', {
        classId,
        limit: LOST_LIMITS.contextSnippetLimit,
      });
      if (primer?.success && Array.isArray(primer.segments)) {
        context.classSnippets = primer.segments.map((seg) => seg.text).filter(Boolean);
      }
    } catch (error) {
      console.warn('[LostRecap] Failed to load class snippets', error);
    }
  }

  try {
    const globalPrimer = await window.api?.invoke?.('class-context:primer', {
      classId: '__global__',
      limit: Math.min(2, LOST_LIMITS.contextSnippetLimit),
    });
    if (globalPrimer?.success && Array.isArray(globalPrimer.segments)) {
      context.globalSnippets = globalPrimer.segments.map((seg) => seg.text).filter(Boolean);
    }
  } catch {
    /* ignore */
  }

  return context;
}

/**
 * Load classes once and cache
 * @returns {Object} Classes map
 */
export async function loadClassesOnce() {
  if (lostState.classes) return lostState.classes;
  if (!window.transcriptStorage?.listClasses) {
    lostState.classes = {};
    return {};
  }
  try {
    const response = await window.transcriptStorage.listClasses();
    const list = response?.classes || response?.result || [];
    const map = {};
    if (Array.isArray(list)) {
      list.forEach((cls) => {
        if (cls?.id) map[cls.id] = cls;
      });
    }
    lostState.classes = map;
    return map;
  } catch (error) {
    console.warn('[LostRecap] Failed to load classes', error);
    lostState.classes = {};
    return {};
  }
}
