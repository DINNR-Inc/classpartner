// src/renderer/audio/audioLevels.js

/**
 * Audio level visualization
 */

/**
 * Update audio level visualization
 * @param {number} level - Audio level percentage (0-100)
 */
export function updateAudioLevel(level) {
  const audioLevelFill = document.getElementById('audio-level-fill');
  const audioLevelText = document.getElementById('audio-level-text');

  if (audioLevelFill && audioLevelText) {
    // Smooth level updates with CSS transitions
    audioLevelFill.style.width = `${level}%`;
    audioLevelText.textContent = `${level}%`;

    // Visual feedback: change colors based on level
    if (level > 70) {
      audioLevelFill.style.background = 'linear-gradient(90deg, rgba(34, 197, 94, 0.8) 0%, rgba(251, 191, 36, 0.8) 60%, rgba(239, 68, 68, 0.8) 100%)';
    } else if (level > 30) {
      audioLevelFill.style.background = 'linear-gradient(90deg, rgba(34, 197, 94, 0.8) 0%, rgba(251, 191, 36, 0.8) 100%)';
    } else {
      audioLevelFill.style.background = 'rgba(34, 197, 94, 0.8)';
    }

    // Add a subtle pulse effect when speaking
    const recordIcon = document.getElementById('record-icon');
    if (recordIcon && level > 10) {
      recordIcon.style.transform = `scale(${1 + (level / 1000)})`;
    } else if (recordIcon) {
      recordIcon.style.transform = 'scale(1)';
    }
  }
}
