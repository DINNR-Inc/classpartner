// src/renderer/ui/layout.js

import { debounce } from '../utils/debounce.js';

/**
 * Responsive layout system
 */

/**
 * Update layout based on screen size
 */
export function updateLayout() {
  const mainContent = document.getElementById('main-content');
  if (!mainContent) return;

  const width = window.innerWidth;
  const height = window.innerHeight;

  // Determine layout based on available space
  if (width < 900 || height < 600) {
    // Single column layout for small screens
    mainContent.className = 'overlay-main-content single-column';
  } else {
    // Two column layout for larger screens
    mainContent.className = 'overlay-main-content two-column';
  }

  // Ensure panels are properly sized
  const panels = document.querySelectorAll('.panel');
  panels.forEach(panel => {
    if (panel.classList.contains('expanded')) {
      panel.style.flex = '1';
    } else if (panel.classList.contains('collapsed')) {
      panel.style.flex = 'none';
    }
  });
}

/**
 * Initialize responsive layout system
 */
export function initializeResponsiveLayout() {
  const mainContent = document.getElementById('main-content');
  if (!mainContent) return;

  // Check initial screen size
  updateLayout();

  // Listen for window resize
  window.addEventListener('resize', debounce(updateLayout, 250));
}
