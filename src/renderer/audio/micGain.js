// src/renderer/audio/micGain.js

/**
 * Microphone gain control
 */

/**
 * Initialize mic gain slider
 * @param {Object} audioService - Audio service instance
 */
export function initializeMicGain(audioService) {
  const gainSlider = document.getElementById('mic-gain-slider');
  const gainValue = document.getElementById('gain-value');

  if (!gainSlider || !gainValue) return;

  // Initialize global mic gain
  window.micGain = parseFloat(gainSlider.value) || 1.0;

  // Update display
  function updateGainDisplay() {
    const gain = parseFloat(gainSlider.value);
    gainValue.textContent = `${gain.toFixed(1)}x`;
    window.micGain = gain;

    // Update gain node if recording
    if (audioService && audioService.gainNode) {
      audioService.gainNode.gain.value = gain;
      console.log('[MIC GAIN] Updated to:', gain);
    }
  }

  // Slider event listener
  gainSlider.addEventListener('input', updateGainDisplay);

  // Initial display update
  updateGainDisplay();

  console.log('[MIC GAIN] Initialized with gain:', window.micGain);
}
