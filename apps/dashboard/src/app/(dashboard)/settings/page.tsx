"use client";

import * as React from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { applyAccentColor, applyThemeSetting } from "@/lib/ui/theme";

type GeneralSettings = {
  theme: "system" | "light" | "dark";
  language: "en" | "fr" | "de" | "es";
  timeFormat: "12h" | "24h";
  transparency: number;
  analyticsOptIn: boolean;
  accentHex: string;
};

const DEFAULT_SETTINGS: GeneralSettings = {
  theme: "system",
  language: "en",
  timeFormat: "12h",
  transparency: 0,
  analyticsOptIn: false,
  accentHex: "#3b82f6",
};

const STORAGE_KEY = "app.generalSettings.v1";
const HEX_COLOR_REGEX = /^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;
const DEFAULT_HUE = 220;

function normalizeFullHex(value: string): string | null {
  if (!HEX_COLOR_REGEX.test(value)) return null;
  if (value.length === 4) {
    const r = value[1];
    const g = value[2];
    const b = value[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return `#${value.slice(1).toLowerCase()}`;
}

function hexToHue(value: string): number | null {
  const normalized = normalizeFullHex(value);
  if (!normalized) return null;
  const r = parseInt(normalized.slice(1, 3), 16) / 255;
  const g = parseInt(normalized.slice(3, 5), 16) / 255;
  const b = parseInt(normalized.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta === 0) return 0;
  let hue = 0;
  switch (max) {
    case r:
      hue = ((g - b) / delta) % 6;
      break;
    case g:
      hue = (b - r) / delta + 2;
      break;
    default:
      hue = (r - g) / delta + 4;
      break;
  }
  hue *= 60;
  if (hue < 0) hue += 360;
  return Math.round(hue);
}

function hueToHex(hue: number, saturation = 0.78, lightness = 0.55): string {
  const normalizedHue = ((hue % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = c * (1 - Math.abs(((normalizedHue / 60) % 2) - 1));
  const m = lightness - c / 2;
  let r1 = 0, g1 = 0, b1 = 0;
  if (normalizedHue < 60) {
    r1 = c;
    g1 = x;
  } else if (normalizedHue < 120) {
    r1 = x;
    g1 = c;
  } else if (normalizedHue < 180) {
    g1 = c;
    b1 = x;
  } else if (normalizedHue < 240) {
    g1 = x;
    b1 = c;
  } else if (normalizedHue < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }
  const toHex = (value: number) => {
    return Math.round((value + m) * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${toHex(r1)}${toHex(g1)}${toHex(b1)}`;
}

function loadSettings(): GeneralSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(s: GeneralSettings) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

export default function SettingsPage() {
  const [settings, setSettings] = React.useState<GeneralSettings>(DEFAULT_SETTINGS);
  const [isInitialLoad, setIsInitialLoad] = React.useState(true);
  const [isMounted, setIsMounted] = React.useState(false);

  const electronApi = React.useMemo(
    () =>
      typeof window !== "undefined"
        ? (window as unknown as {
            electronAPI?: {
              getSettings?: () => Promise<{ generalSettings?: Partial<GeneralSettings> }>;
              updateSettings?: (settings: unknown) => Promise<unknown>;
            };
          }).electronAPI
        : undefined,
    []
  );

  // Load settings on mount
  React.useEffect(() => {
    const load = async () => {
      // Load from localStorage first
      const localSettings = loadSettings();
      setSettings(localSettings);
      setIsMounted(true);

      // Then try to load from Electron if available
      if (electronApi?.getSettings) {
        try {
          const snapshot = await electronApi.getSettings();
          const general = snapshot?.generalSettings;
          if (general && typeof general === "object") {
            setSettings(prev => ({ ...prev, ...general }));
          }
        } catch (error) {
          console.warn("Failed to load general settings from desktop bridge", error);
        }
      }
      setIsInitialLoad(false);
    };
    void load();
  }, [electronApi]);

  // Auto-save on settings change
  React.useEffect(() => {
    if (isInitialLoad) return;

    const save = async () => {
      if (electronApi?.updateSettings) {
        try {
          await electronApi.updateSettings({ generalSettings: settings });
        } catch (error) {
          console.error("Failed to sync general settings with desktop bridge", error);
        }
      }
      saveSettings(settings);
    };
    void save();
  }, [settings, electronApi, isInitialLoad]);

  // Apply theme
  React.useEffect(() => {
    applyThemeSetting(settings.theme);
    if (settings.theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = () => applyThemeSetting("system");
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, [settings.theme]);

  // Apply accent color
  const isAccentHexValid = HEX_COLOR_REGEX.test(settings.accentHex.trim());
  React.useEffect(() => {
    if (!isAccentHexValid) return;
    applyAccentColor(settings.accentHex);
  }, [settings.accentHex, isAccentHexValid]);

  const update = <K extends keyof GeneralSettings>(key: K, value: GeneralSettings[K]) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const accentHue = React.useMemo(
    () => hexToHue(settings.accentHex.trim()) ?? DEFAULT_HUE,
    [settings.accentHex]
  );

  const accentPreview = React.useMemo(
    () => (isAccentHexValid ? settings.accentHex.trim() : hueToHex(accentHue)),
    [settings.accentHex, accentHue, isAccentHexValid]
  );

  const handleAccentHueChange = React.useCallback(
    (values: number[]) => {
      const hue = values[0] ?? 0;
      const nextHex = hueToHex(hue);
      update("accentHex", nextHex);
    },
    []
  );

  // Prevent hydration mismatch by not rendering until mounted
  if (!isMounted) {
    return null;
  }

  return (
    <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-1 py-4">
      <div className="space-y-2">
        <h1 className="text-2xl font-normal tracking-tight md:text-3xl" style={{ fontFamily: '"Work Sans", sans-serif' }}>
          Settings
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure appearance, behaviour, and privacy.
        </p>
      </div>

      <div className="w-full space-y-12">
        {/* Appearance Section */}
        <div className="space-y-6">
          <div>
            <h2 className="text-2xl font-light mb-1" style={{ fontFamily: '"Work Sans", sans-serif' }}>
              Appearance
            </h2>
            <p className="text-sm text-muted-foreground">Customize how the app looks.</p>
          </div>

          <div className="space-y-6">
            <div className="flex items-center justify-between py-4 border-b border-border">
              <div className="flex-1">
                <Label htmlFor="theme" className="text-sm font-normal">Theme</Label>
                <p className="text-xs text-muted-foreground mt-0.5">Use your OS preference or force light/dark.</p>
              </div>
              <div className="flex-1 max-w-md">
                <Select
                  value={settings.theme}
                  onValueChange={(v: "system" | "light" | "dark") => update("theme", v)}
                >
                  <SelectTrigger id="theme" className="w-full rounded-xl">
                    <SelectValue placeholder="Select theme" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>Theme</SelectLabel>
                      <SelectItem value="system">System</SelectItem>
                      <SelectItem value="light">Light</SelectItem>
                      <SelectItem value="dark">Dark</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-start justify-between py-4 border-b border-border">
              <div className="flex-1">
                <Label htmlFor="accent" className="text-sm font-normal">Accent colour</Label>
                <p className="text-xs text-muted-foreground mt-0.5">Use the slider or enter a HEX value.</p>
              </div>
              <div className="flex-1 max-w-md space-y-3">
                <div className="flex items-center gap-3">
                  <Slider
                    id="accent-hue"
                    value={[accentHue]}
                    min={0}
                    max={360}
                    step={1}
                    onValueChange={handleAccentHueChange}
                    aria-label="Accent hue"
                    className="hue-slider flex-1"
                  />
                  <span
                    className="size-8 rounded-md border border-border shadow-sm flex-shrink-0"
                    style={{ backgroundColor: accentPreview }}
                    aria-label="Current accent preview"
                  />
                </div>
                <Input
                  id="accent"
                  value={settings.accentHex}
                  onChange={(e) => update("accentHex", e.target.value)}
                  placeholder="#3b82f6"
                  pattern="^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$"
                  title="Enter a valid 3- or 6-digit hex colour (e.g., #3b82f6)"
                  className="font-mono rounded-xl"
                />
                {!isAccentHexValid && (
                  <p className="text-xs text-destructive">Enter a valid hex colour such as #3b82f6.</p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between py-4 border-b border-border">
              <div className="flex-1">
                <Label className="text-sm font-normal">Window transparency</Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  0% is opaque, 100% is fully transparent. Current: {settings.transparency}%
                </p>
              </div>
              <div className="flex-1 max-w-md">
                <Slider
                  value={[settings.transparency]}
                  min={0}
                  max={100}
                  step={1}
                  onValueChange={(v) => update("transparency", v[0] ?? 0)}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Preferences Section */}
        <div className="space-y-6 pb-6">
          <div>
            <h2 className="text-2xl font-light mb-1" style={{ fontFamily: '"Work Sans", sans-serif' }}>
              Preferences
            </h2>
            <p className="text-sm text-muted-foreground">Language, time format, and privacy settings.</p>
          </div>

          <div className="space-y-6">
            <div className="flex items-center justify-between py-4 border-b border-border">
              <div className="flex-1">
                <Label htmlFor="language" className="text-sm font-normal">Language</Label>
                <p className="text-xs text-muted-foreground mt-0.5">Applies after restart in some views.</p>
              </div>
              <div className="flex-1 max-w-md">
                <Select
                  value={settings.language}
                  onValueChange={(v: "en" | "fr" | "de" | "es") => update("language", v)}
                >
                  <SelectTrigger id="language" className="w-full rounded-xl">
                    <SelectValue placeholder="Select language" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>Language</SelectLabel>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="fr">Français</SelectItem>
                      <SelectItem value="de">Deutsch</SelectItem>
                      <SelectItem value="es">Español</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between py-4 border-b border-border">
              <div className="flex-1">
                <Label htmlFor="timeFormat" className="text-sm font-normal">Time format</Label>
                <p className="text-xs text-muted-foreground mt-0.5">Choose between 12-hour and 24-hour format.</p>
              </div>
              <div className="flex-1 max-w-md">
                <Select
                  value={settings.timeFormat}
                  onValueChange={(v: "12h" | "24h") => update("timeFormat", v)}
                >
                  <SelectTrigger id="timeFormat" className="w-full rounded-xl">
                    <SelectValue placeholder="Select time format" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>Time format</SelectLabel>
                      <SelectItem value="12h">12-hour (1:30 PM)</SelectItem>
                      <SelectItem value="24h">24-hour (13:30)</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between py-4 border-b border-border">
              <div className="flex-1">
                <p className="text-sm font-normal">Usage analytics</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Helps improve the app. No transcripts or personal content are collected.
                </p>
              </div>
              <div className="flex-shrink-0">
                <Switch
                  checked={settings.analyticsOptIn}
                  onCheckedChange={(v) => update("analyticsOptIn", v)}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
