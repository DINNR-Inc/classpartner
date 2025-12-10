// src/renderer/features/resize.js
// Window resize functionality
// Extracted from renderer.js lines 885-984

/**
 * Setup resize handles for frameless window
 */
export function setupResizeHandles() {
  const resizeBottom = document.getElementById('resize-bottom');
  const resizeRight = document.getElementById('resize-right');
  const resizeBottomRight = document.getElementById('resize-bottom-right');

  let isResizing = false;
  let startX, startY, startWidth, startHeight;

  function startResize(e, direction) {
    isResizing = true;
    startX = e.screenX;
    startY = e.screenY;

    // Get current window size from Electron instead of DOM
    window.electronAPI.getWindowBounds().then(bounds => {
      startWidth = bounds.width;
      startHeight = bounds.height;
    });

    document.addEventListener('mousemove', (e) => resizeMove(e, direction));
    document.addEventListener('mouseup', stopResize);
    e.preventDefault();
  }

  function resizeMove(e, direction) {
    if (!isResizing || startWidth === undefined) return;

    const deltaX = e.screenX - startX;
    const deltaY = e.screenY - startY;

    let newWidth = startWidth;
    let newHeight = startHeight;

    if (direction.includes('right')) {
      newWidth = Math.max(300, startWidth + deltaX);
    }
    if (direction.includes('bottom')) {
      newHeight = Math.max(150, startHeight + deltaY);
    }

    // Update Electron window size
    window.electronAPI.resizeWindow(newWidth, newHeight);
  }

  function stopResize() {
    isResizing = false;
    document.removeEventListener('mousemove', resizeMove);
    document.removeEventListener('mouseup', stopResize);
  }

  // Add event listeners
  if (resizeBottom) {
    resizeBottom.addEventListener('mousedown', (e) => startResize(e, 'bottom'));
  }
  if (resizeRight) {
    resizeRight.addEventListener('mousedown', (e) => startResize(e, 'right'));
  }
  if (resizeBottomRight) {
    resizeBottomRight.addEventListener('mousedown', (e) => startResize(e, 'bottom-right'));
  }
}
