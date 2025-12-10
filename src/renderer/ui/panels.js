// src/renderer/ui/panels.js

import { updateLayout } from './layout.js';

/**
 * Panel management - collapsible panels and toggles
 */

/**
 * Toggle panel collapsed/expanded state
 * @param {HTMLElement} panel - Panel element
 */
export function togglePanel(panel) {
  if (!panel) return;
  const isCollapsed = panel.classList.contains('collapsed');

  if (isCollapsed) {
    panel.classList.remove('collapsed');
    panel.classList.add('expanded');
  } else {
    panel.classList.remove('expanded');
    panel.classList.add('collapsed');
  }

  // Update layout after toggle
  updateLayout();
}

/**
 * Toggle panel by ID
 * @param {string} panelId - Panel element ID
 */
export function togglePanelById(panelId) {
  const panel = document.getElementById(panelId);
  if (!panel) return;

  if (panel.classList.contains('collapsible')) {
    togglePanel(panel);
  } else if (panelId === 'lost-panel') {
    const isExpanded = panel.classList.contains('expanded');
    if (isExpanded) {
      panel.classList.remove('expanded');
      panel.classList.remove('visible');
      panel.style.display = 'none';
    } else {
      panel.classList.add('expanded');
      panel.classList.add('visible');
      panel.style.display = 'block';
    }
  }
}

/**
 * Toggle Q&A panel
 */
export function toggleQAPanel() {
  togglePanelById('ai-panel'); // Q&A is part of AI panel
}

/**
 * Initialize panel toggles for collapsible panels
 */
export function initializePanelToggles() {
  const panels = document.querySelectorAll('.panel.collapsible');

  panels.forEach(panel => {
    const header = panel.querySelector('.panel-header');
    const toggle = panel.querySelector('.panel-toggle');

    if (header && toggle) {
      // Toggle on header click
      header.addEventListener('click', (e) => {
        if (e.target === toggle) return; // Don't toggle if clicking the toggle button
        togglePanel(panel);
      });

      // Toggle on toggle button click
      toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        togglePanel(panel);
      });
    }
  });
}

/**
 * Initialize lost panel toggle
 */
export function initializeLostPanelToggle() {
  const lostPanelToggle = document.getElementById('lost-panel-toggle');
  const lostPanel = document.getElementById('lost-panel');

  if (lostPanelToggle && lostPanel) {
    lostPanelToggle.addEventListener('click', () => {
      const isExpanded = lostPanel.classList.contains('expanded');
      if (isExpanded) {
        lostPanel.classList.remove('expanded');
        lostPanel.classList.remove('visible');
        lostPanel.style.display = 'none';
      } else {
        lostPanel.classList.add('expanded');
        lostPanel.classList.add('visible');
        lostPanel.style.display = 'block';
      }
    });
  }
}
