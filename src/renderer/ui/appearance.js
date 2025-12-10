// src/renderer/ui/appearance.js

import { appearanceState } from '../core/state.js';

/**
 * Appearance and theming module
 * Handles colors, transparency, and dark mode
 */

/**
 * Normalize hex color value
 * @param {string} value - Hex color value
 * @returns {string|null} Normalized hex color or null
 */
function normalizeHex(value) {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  const hex = trimmed.startsWith('#') ? trimmed.slice(1) : trimmed;
  if (!/^(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex)) return null;
  const expanded = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
  return `#${expanded.slice(0, 6)}`.toLowerCase();
}

/**
 * Linearize color channel for luminance calculation
 * @param {number} channel - Color channel value (0-1)
 * @returns {number} Linearized value
 */
function linearize(channel) {
  return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
}

/**
 * Get readable text color based on background luminance
 * @param {string} hex - Background hex color
 * @returns {string} Text color (black or white)
 */
function getReadableText(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const luminance = 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
  return luminance > 0.6 ? '#0f172a' : '#ffffff';
}

/**
 * Apply accent color to CSS variables
 * @param {string} accent - Accent color hex value
 */
export function applyAccentColor(accent) {
  if (typeof document === 'undefined') return;
  const normalized = normalizeHex(accent) || appearanceState.accentHex;
  const foreground = getReadableText(normalized);
  const root = document.documentElement;
  const accentVars = {
    '--primary': normalized,
    '--primary-foreground': foreground,
    '--accent': normalized,
    '--accent-foreground': foreground,
    '--sidebar-accent': normalized,
    '--sidebar-accent-foreground': foreground,
    '--sidebar-primary': normalized,
    '--sidebar-primary-foreground': foreground,
  };
  Object.entries(accentVars).forEach(([key, value]) => root.style.setProperty(key, value));
  appearanceState.accentHex = normalized;
}

/**
 * Apply transparency setting to CSS variables
 * @param {number} value - Transparency percentage (0-100)
 */
export function applyTransparencySetting(value) {
  if (typeof document === 'undefined') return;
  const percent = Math.max(0, Math.min(100, Number(value) || 0));
  const normalized = 1 - percent / 100;
  const clamp = (min, max, val) => Math.min(max, Math.max(min, val));
  const surface = clamp(0.14, 0.96 - 0.82 * (percent / 100), 0.96);
  const muted = clamp(0.08, surface - 0.05, 0.9);
  const background = clamp(0.04, surface - 0.12, 0.86);
  const hover = clamp(0.02, 0.02 + 0.06 * normalized, 0.08);
  const hoverStrong = clamp(0.03, 0.04 + 0.08 * normalized, 0.12);
  const root = document.documentElement;
  root.style.setProperty('--cp-surface-opacity', surface.toFixed(3));
  root.style.setProperty('--cp-surface-muted-opacity', muted.toFixed(3));
  root.style.setProperty('--cp-background-opacity', background.toFixed(3));
  root.style.setProperty('--cp-hover-opacity', hover.toFixed(3));
  root.style.setProperty('--cp-hover-strong-opacity', hoverStrong.toFixed(3));
  appearanceState.transparency = percent;
}

/**
 * Apply theme setting (light/dark/system)
 * @param {string} theme - Theme value ('light', 'dark', or 'system')
 */
export function applyThemeSetting(theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'system') {
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
    root.classList.toggle('dark', prefersDark);
    root.dataset.theme = prefersDark ? 'brand-dark' : 'brand';
  } else {
    const isDark = theme === 'dark';
    root.classList.toggle('dark', isDark);
    root.dataset.theme = isDark ? 'brand-dark' : 'brand';
  }
  appearanceState.theme = theme;
}

/**
 * Initialize appearance settings from Electron API
 */
export async function initializeAppearance() {
  if (typeof window === 'undefined') return;
  try {
    const settings = await window.electronAPI?.getSettings?.();
    const general = settings?.generalSettings;
    if (general) {
      if (typeof general.theme === 'string') {
        applyThemeSetting(general.theme);
      }
      if (typeof general.accentHex === 'string') {
        applyAccentColor(general.accentHex);
      }
      if (typeof general.transparency === 'number') {
        applyTransparencySetting(general.transparency);
      }
    }
  } catch (error) {
    console.warn('[Overlay] Failed to apply appearance settings:', error);
  }

  // Listen for settings updates
  window.electronAPI?.onSettingsUpdated?.((snapshot) => {
    const general = snapshot?.generalSettings;
    if (!general) return;
    if (typeof general.theme === 'string' && general.theme !== appearanceState.theme) {
      applyThemeSetting(general.theme);
    }
    if (
      typeof general.accentHex === 'string' &&
      normalizeHex(general.accentHex) !== appearanceState.accentHex
    ) {
      applyAccentColor(general.accentHex);
    }
    if (
      typeof general.transparency === 'number' &&
      general.transparency !== appearanceState.transparency
    ) {
      applyTransparencySetting(general.transparency);
    }
  });
}
