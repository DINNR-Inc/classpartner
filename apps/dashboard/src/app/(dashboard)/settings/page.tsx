"use client";

import * as React from "react";
import Color from "color";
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
import {
  ColorPicker,
  ColorPickerSelection,
  ColorPickerHue,
} from "@/components/kibo-ui/color-picker";
import { useSettings } from "@/lib/settings/provider";

const HEX_COLOR_REGEX = /^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;

export default function SettingsPage() {
  const { settings, updateSettings, isLoading } = useSettings();
  const [isMounted, setIsMounted] = React.useState(false);

  // Prevent hydration mismatch
  React.useEffect(() => {
    setIsMounted(true);
  }, []);

  const update = React.useCallback(
    <K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) => {
      void updateSettings({ [key]: value });
    },
    [updateSettings]
  );

  const isAccentHexValid = HEX_COLOR_REGEX.test(settings.accentHex?.trim() ?? "");

  const accentPreview = React.useMemo(
    () => (isAccentHexValid ? settings.accentHex.trim() : "#3b82f6"),
    [settings.accentHex, isAccentHexValid]
  );

  const handleCustomColorChange = React.useCallback((value: unknown) => {
    // value is [r, g, b, a] array from the color picker
    const rgba = value as number[];
    if (Array.isArray(rgba) && rgba.length >= 3) {
      const hex = Color.rgb(rgba[0], rgba[1], rgba[2]).hex();
      update("accentHex", hex);
    }
  }, [update]);

  // Prevent hydration mismatch and wait for settings to load
  if (!isMounted || isLoading) {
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
                <p className="text-xs text-muted-foreground mt-0.5">Pick a custom colour or enter a HEX value.</p>
              </div>
              <div className="flex-1 max-w-md space-y-3">
                {/* Hex Input */}
                <div className="flex items-center gap-2">
                  <div
                    className="w-10 h-10 rounded-lg shrink-0 border border-border"
                    style={{ backgroundColor: accentPreview }}
                  />
                  <Input
                    id="accent"
                    value={settings.accentHex}
                    onChange={(e) => update("accentHex", e.target.value)}
                    placeholder="#3B82F6"
                    className="font-mono text-sm h-10 rounded-xl"
                    maxLength={7}
                  />
                </div>
                {!isAccentHexValid && (
                  <p className="text-xs text-destructive">Enter a valid hex colour such as #3b82f6.</p>
                )}

                {/* Custom Color Picker */}
                <div className="p-2 -mx-2">
                  <ColorPicker
                    defaultValue={accentPreview}
                    onChange={handleCustomColorChange as (value: Parameters<typeof Color.rgb>[0]) => void}
                    className="gap-3"
                  >
                    <ColorPickerSelection className="h-32 rounded-xl" />
                    <ColorPickerHue className="mt-2" />
                  </ColorPicker>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between py-4 border-b border-border">
              <div className="flex-1">
                <Label className="text-sm font-normal">Window transparency</Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Adjust how transparent the overlay window appears. Current: {Math.round((settings.transparency / 50) * 100)}%
                </p>
              </div>
              <div className="flex-1 max-w-md">
                <Slider
                  value={[Math.round((settings.transparency / 50) * 100)]}
                  min={0}
                  max={100}
                  step={1}
                  onValueChange={(v) => {
                    const sliderValue = v[0] ?? 0;
                    const actualTransparency = Math.round((sliderValue / 100) * 50);
                    update("transparency", actualTransparency);
                  }}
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
