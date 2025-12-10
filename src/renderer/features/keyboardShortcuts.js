// src/renderer/features/keyboardShortcuts.js
// Keyboard shortcuts handling
// Extracted from renderer.js lines 338-385

import { hideContextMenu } from '../ui/contextMenu.js';
import { togglePanelById, toggleQAPanel } from '../ui/panels.js';
import { triggerLostMoment } from '../lost/lostCore.js';

/**
 * Initialize keyboard shortcuts
 */
export function initializeKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    // Escape key hides context menu
    if (e.key === 'Escape') {
      hideContextMenu();
    }

    const key = typeof e.key === 'string' ? e.key.toLowerCase() : '';

    // Lost moment trigger (Cmd/Ctrl + L)
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && key === 'l') {
      const target = e.target;
      const tag = target?.tagName?.toLowerCase();
      const isEditable =
        target?.isContentEditable ||
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select';
      if (isEditable) return;
      e.preventDefault();
      triggerLostMoment('hotkey');
    }

    // Panel toggle shortcuts
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey) {
      const target = e.target;
      const tag = target?.tagName?.toLowerCase();
      const isEditable =
        target?.isContentEditable ||
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select';
      if (isEditable) return;

      if (key === '1') {
        e.preventDefault();
        togglePanelById('transcript-panel');
      } else if (key === '2') {
        e.preventDefault();
        togglePanelById('ai-panel');
      } else if (key === '3') {
        e.preventDefault();
        togglePanelById('lost-panel');
      } else if (key === '4') {
        e.preventDefault();
        toggleQAPanel();
      }
    }
  });
}

/**
 * Initialize drag prevention
 */
export function initializeDragPrevention() {
  // Prevent default drag behavior on images and other elements
  document.addEventListener('dragstart', (e) => {
    e.preventDefault();
  });
}

/**
 * Initialize drag functionality placeholder
 */
export function initializeDragFunctionality() {
  // Using native Electron dragging via CSS -webkit-app-region: drag
  // No custom JavaScript dragging needed
  console.log('[DRAG] Using native Electron window dragging');
}
