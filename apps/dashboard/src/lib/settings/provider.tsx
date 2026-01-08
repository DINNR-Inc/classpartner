"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { applyThemeSetting, applyAccentColor } from "@/lib/ui/theme";

/**
 * General settings shape
 */
export type GeneralSettings = {
  theme: "system" | "light" | "dark";
  language: "en" | "fr" | "de" | "es";
  launchOnStartup: boolean;
  minimizeToTray: boolean;
  confirmOnExit: boolean;
  alwaysOnTop: boolean;
  transparency: number; // 0..100
  analyticsOptIn: boolean;
  accentHex: string;
  timeFormat?: "12h" | "24h";
  audioMode?: "system" | "microphone"; // Audio capture mode
  selectedMicrophoneId?: string | null; // Selected microphone device ID
};

const DEFAULT_SETTINGS: GeneralSettings = {
  theme: "system",
  language: "en",
  launchOnStartup: true,
  minimizeToTray: true,
  confirmOnExit: true,
  alwaysOnTop: false,
  transparency: 0,
  analyticsOptIn: false,
  accentHex: "#3b82f6",
  timeFormat: "12h",
  audioMode: "microphone", // Default to microphone mode
  selectedMicrophoneId: null,
};

type SettingsContextValue = {
  settings: GeneralSettings;
  updateSettings: (partial: Partial<GeneralSettings>) => Promise<void>;
  isLoading: boolean;
};

const SettingsContext = React.createContext<SettingsContextValue | null>(null);

/**
 * Global Settings Provider
 * - Loads settings from electron-store on mount
 * - Applies theme and accent immediately
 * - Subscribes to cross-window updates
 * - Provides settings via React Context
 */
export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = React.useState<GeneralSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = React.useState(true);
  const { setTheme } = useTheme();

  const electronApi = React.useMemo(
    () =>
      typeof window !== "undefined"
        ? (window as unknown as {
            electronAPI?: {
              getSettings?: () => Promise<{ generalSettings?: Partial<GeneralSettings> }>;
              updateSettings?: (settings: unknown) => Promise<unknown>;
              onSettingsUpdated?: (callback: (snapshot: unknown) => void) => () => void;
            };
          }).electronAPI
        : undefined,
    []
  );

  // Load settings once on mount
  React.useEffect(() => {
    let mounted = true;

    const load = async () => {
      setIsLoading(true);
      try {
        let merged = { ...DEFAULT_SETTINGS };

        if (electronApi?.getSettings) {
          try {
            const snapshot = await electronApi.getSettings();
            const general = snapshot?.generalSettings;
            if (general && typeof general === "object") {
              merged = { ...merged, ...general };
            }
          } catch (error) {
            console.warn("Failed to load settings from electron-store", error);
          }
        }

        if (!mounted) return;

        setSettings(merged);

        // Apply settings immediately to DOM (but not next-themes yet)
        applyThemeSetting(merged.theme);
        if (merged.accentHex) {
          applyAccentColor(merged.accentHex);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    void load();

    return () => {
      mounted = false;
    };
  }, [electronApi]);

  // Sync theme to next-themes whenever settings.theme changes
  React.useEffect(() => {
    if (!isLoading) {
      setTheme(settings.theme);
    }
  }, [settings.theme, isLoading, setTheme]);

  // Subscribe to cross-window settings updates
  React.useEffect(() => {
    if (!electronApi?.onSettingsUpdated) return;

    const unsubscribe = electronApi.onSettingsUpdated((snapshot) => {
      if (snapshot && typeof snapshot === "object" && "generalSettings" in snapshot) {
        const general = (snapshot as { generalSettings?: Partial<GeneralSettings> }).generalSettings;
        if (general && typeof general === "object") {
          setSettings((prevSettings) => {
            const updated = { ...DEFAULT_SETTINGS, ...general };

            // Only apply changes if they actually changed
            if (updated.theme !== prevSettings.theme) {
              applyThemeSetting(updated.theme);
            }
            if (updated.accentHex && updated.accentHex !== prevSettings.accentHex) {
              applyAccentColor(updated.accentHex);
            }

            return updated;
          });
        }
      }
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [electronApi]);

  // Update settings function
  const updateSettings = React.useCallback(
    async (partial: Partial<GeneralSettings>) => {
      // Use functional update to avoid dependency on settings
      setSettings((prevSettings) => {
        const next = { ...prevSettings, ...partial };

        // Persist to electron store
        if (electronApi?.updateSettings) {
          electronApi.updateSettings({ generalSettings: next }).catch((error) => {
            console.error("Failed to persist settings to electron-store", error);
          });
        } else {
          console.warn("electronAPI not available - settings will not persist");
        }

        // Apply changes immediately (next-themes sync happens via effect)
        if (partial.theme !== undefined) {
          applyThemeSetting(partial.theme);
        }
        if (partial.accentHex !== undefined) {
          applyAccentColor(partial.accentHex);
        }

        return next;
      });
    },
    [electronApi]
  );

  const value = React.useMemo(
    () => ({
      settings,
      updateSettings,
      isLoading,
    }),
    [settings, updateSettings, isLoading]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

/**
 * Hook to access settings context
 * @throws Error if used outside SettingsProvider
 */
export function useSettings() {
  const context = React.useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within SettingsProvider");
  }
  return context;
}
