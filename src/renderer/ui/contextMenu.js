// src/renderer/ui/contextMenu.js

/**
 * Context menu functionality
 */

/**
 * Show context menu at specific coordinates
 * @param {number} x - X coordinate
 * @param {number} y - Y coordinate
 */
export function showContextMenu(x, y) {
  const contextMenu = document.getElementById('context-menu');
  if (!contextMenu) return;
  contextMenu.style.left = `${x}px`;
  contextMenu.style.top = `${y}px`;
  contextMenu.style.display = 'block';
}

/**
 * Hide context menu
 */
export function hideContextMenu() {
  const contextMenu = document.getElementById('context-menu');
  if (!contextMenu) return;
  contextMenu.style.display = 'none';
}

/**
 * Update always on top checkbox status
 * @param {boolean} isOnTop - Whether window is always on top
 */
export async function updateAlwaysOnTopStatus(isOnTop) {
  if (isOnTop === undefined) {
    // Query current status
    isOnTop = await window.electronAPI.isAlwaysOnTop();
  }

  const checkMark = document.getElementById('always-on-top-check');
  if (checkMark) {
    checkMark.style.display = isOnTop ? 'inline' : 'none';
  }
}

/**
 * Initialize context menu functionality
 */
export function initializeContextMenu() {
  const overlayRoot = document.querySelector('.overlay-root');
  if (!overlayRoot) return;

  overlayRoot.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    showContextMenu(event.clientX, event.clientY);
  });

  document.addEventListener('click', () => hideContextMenu());

  const toggleAlwaysOnTop = document.getElementById('toggle-always-on-top');
  toggleAlwaysOnTop?.addEventListener('click', async (event) => {
    event.stopPropagation();
    const isOnTop = await window.electronAPI.toggleAlwaysOnTop();
    updateAlwaysOnTopStatus(isOnTop);
    hideContextMenu();
  });
}
