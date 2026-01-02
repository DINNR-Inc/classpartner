"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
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
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useSettings } from "@/lib/settings/provider";

/**
 * Public helper — call this from your sidebar's "General Settings" item:
 * onClick={() => openGeneralSettingsDialog()}
 */
export function openGeneralSettingsDialog() {
  window.dispatchEvent(new CustomEvent("open-general-settings-dialog"));
}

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

/**
 * GeneralSettingsDialog
 * - Renders a modal settings window using shadcn/ui Dialog
 * - Opens when you call openGeneralSettingsDialog()
 * - Uses global SettingsProvider (single source of truth)
 */
export default function GeneralSettingsDialog() {
  const { settings: globalSettings, updateSettings, isLoading } = useSettings();
  const [open, setOpen] = React.useState(false);
  const [localSettings, setLocalSettings] = React.useState(globalSettings);
  const [dirty, setDirty] = React.useState(false);

  // Sync local state when dialog opens or global settings change
  React.useEffect(() => {
    setLocalSettings(globalSettings);
    setDirty(false);
  }, [globalSettings, open]);

  const accentHexValue = (localSettings.accentHex ?? "").trim();
  const isAccentHexValid = HEX_COLOR_REGEX.test(accentHexValue);

  // Open on custom event
  React.useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("open-general-settings-dialog", onOpen);
    return () => window.removeEventListener("open-general-settings-dialog", onOpen);
  }, []);

  // Helpers
  const update = React.useCallback(<K extends keyof typeof globalSettings>(key: K, value: (typeof globalSettings)[K]) => {
    setLocalSettings((prev) => {
      const next = { ...prev, [key]: value };
      setDirty(JSON.stringify(next) !== JSON.stringify(globalSettings));
      return next;
    });
  }, [globalSettings]);

  const accentHue = React.useMemo(() => hexToHue(accentHexValue) ?? DEFAULT_HUE, [accentHexValue]);
  const accentPreview = React.useMemo(
    () => (isAccentHexValid ? accentHexValue : hueToHex(accentHue)),
    [accentHexValue, accentHue, isAccentHexValid]
  );
  const handleAccentHueChange = React.useCallback(
    (values: number[]) => {
      const hue = values[0] ?? 0;
      const nextHex = hueToHex(hue);
      update("accentHex", nextHex);
    },
    [update]
  );

  const handleSave = async () => {
    if (!isAccentHexValid) {
      console.warn("Blocked save because accent color is invalid.");
      return;
    }

    const next = { ...localSettings, accentHex: accentHexValue };

    try {
      await updateSettings(next);
      setDirty(false);
      setOpen(false);
    } catch (error) {
      console.error("Failed to save settings", error);
    }
  };

  const handleCancel = () => {
    setLocalSettings(globalSettings);
    setDirty(false);
    setOpen(false);
  };

  const handleReset = () => {
    const defaults = {
      theme: "system" as const,
      language: "en" as const,
      launchOnStartup: true,
      minimizeToTray: true,
      confirmOnExit: true,
      alwaysOnTop: false,
      transparency: 0,
      analyticsOptIn: false,
      accentHex: "#3b82f6",
    };
    setLocalSettings(defaults);
    setDirty(JSON.stringify(defaults) !== JSON.stringify(globalSettings));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className="w-[92vw] max-w-3xl max-h-[85vh] p-0 overflow-hidden rounded-2xl"
        aria-busy={isLoading}
      >
        <DialogHeader className="px-6 pt-6">
          <DialogTitle>General Settings</DialogTitle>
          <DialogDescription>Configure appearance, behaviour, and privacy.</DialogDescription>
        </DialogHeader>

        <div className="settings-scroll-area max-h-[70vh] overflow-y-auto px-6 pb-6">
          {isLoading ? (
            <>
              <Separator className="my-4" />
              <SettingsSkeleton />
            </>
          ) : (
            <>
              <Separator className="my-4" />

            {/* Appearance */}
            <section className="py-2 space-y-4">
              <h3 className="text-sm font-medium text-muted-foreground">Appearance</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="theme">Theme</Label>
                  <Select
                    value={localSettings.theme}
                    onValueChange={(v: "system" | "light" | "dark") => update("theme", v)}
                  >
                    <SelectTrigger id="theme" className="w-full">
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
                  <p className="text-xs text-muted-foreground">
                    Use your OS preference or force light/dark.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="accent">Accent colour</Label>
                  <div className="space-y-3 rounded-lg border border-border/60 bg-card/60 p-3">
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <Slider
                          id="accent-hue"
                          value={[accentHue]}
                          min={0}
                          max={360}
                          step={1}
                          onValueChange={handleAccentHueChange}
                          aria-label="Accent hue"
                          className="hue-slider flex-1 min-w-[200px]"
                        />
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>Preview</span>
                          <span
                            className="size-8 rounded-md border border-border shadow-sm"
                            style={{ backgroundColor: accentPreview }}
                            aria-label="Current accent preview"
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Input
                          id="accent"
                          value={localSettings.accentHex}
                          onChange={(e) => update("accentHex", e.target.value)}
                          placeholder="#3b82f6"
                          pattern="^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$"
                          title="Enter a valid 3- or 6-digit hex colour (e.g., #3b82f6)"
                          className="font-mono"
                        />
                        {isAccentHexValid ? (
                          <p className="text-xs text-muted-foreground">Use the slider or enter a HEX value.</p>
                        ) : (
                          <p className="text-xs text-destructive">Enter a valid hex colour such as #3b82f6.</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 md:col-span-2">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label>Window transparency</Label>
                      <p className="text-xs text-muted-foreground">
                        Adjust how transparent the overlay window appears. Current: {Math.round((localSettings.transparency / 50) * 100)}%
                      </p>
                    </div>
                  </div>
                  <Slider
                    value={[Math.round((localSettings.transparency / 50) * 100)]}
                    min={0}
                    max={100}
                    step={1}
                    onValueChange={(v) => {
                      const sliderValue = v[0] ?? 0;
                      const actualTransparency = Math.round((sliderValue / 100) * 50);
                      update("transparency", actualTransparency);
                    }}
                  />
                </div>
              </div>
            </section>

            <Separator className="my-4" />

            {/* Behaviour */}
            <section className="py-2 space-y-4">
              <h3 className="text-sm font-medium text-muted-foreground">Behaviour</h3>

              <div className="grid gap-4">
                <ToggleRow
                  label="Launch on startup"
                  description="Start the app when you sign in."
                  checked={localSettings.launchOnStartup}
                  onCheckedChange={(v) => update("launchOnStartup", v)}
                />
                <ToggleRow
                  label="Minimise to tray"
                  description="Keep the app running in the background when closed."
                  checked={localSettings.minimizeToTray}
                  onCheckedChange={(v) => update("minimizeToTray", v)}
                />
                <ToggleRow
                  label="Confirm on exit"
                  description="Ask before quitting the application."
                  checked={localSettings.confirmOnExit}
                  onCheckedChange={(v) => update("confirmOnExit", v)}
                />
                <ToggleRow
                  label="Always on top"
                  description="Keep the window above others."
                  checked={localSettings.alwaysOnTop}
                  onCheckedChange={(v) => update("alwaysOnTop", v)}
                />
              </div>
            </section>

            <Separator className="my-4" />

            {/* Language & Privacy */}
            <section className="pt-2 pb-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="language">Language</Label>
                  <Select
                    value={localSettings.language}
                    onValueChange={(v: "en" | "fr" | "de" | "es") => update("language", v)}
                  >
                    <SelectTrigger id="language" className="w-full">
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
                  <p className="text-xs text-muted-foreground">Applies after restart in some views.</p>
                </div>

                <div className="space-y-2">
                  <Label>Usage analytics</Label>
                  <ToggleInline
                    checked={localSettings.analyticsOptIn}
                    onCheckedChange={(v) => update("analyticsOptIn", v)}
                    labelOn="Enabled"
                    labelOff="Disabled"
                  />
                  <p className="text-xs text-muted-foreground">
                    Helps improve the app. No transcripts or personal content are collected.
                  </p>
                </div>
              </div>

              <div className={cn("mt-6 flex items-center justify-between gap-3")}>
                <Button variant="ghost" onClick={handleReset} disabled={isLoading}>
                  Reset to defaults
                </Button>
                <div className="flex items-center gap-3">
                  <Button variant="outline" onClick={handleCancel}>
                    Cancel
                  </Button>
                  <Button onClick={handleSave} disabled={!dirty || isLoading || !isAccentHexValid}>
                    {isLoading ? "Loading..." : "Save changes"}
                  </Button>
                </div>
              </div>
            </section>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SettingsSkeleton() {
  return (
    <div className="space-y-6 px-6 pb-6" aria-hidden="true">
      {[0, 1, 2].map((section) => (
        <div key={section} className="space-y-3 rounded-xl border border-border/60 p-4">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-5/6" />
          <Skeleton className="h-10 w-2/3" />
        </div>
      ))}
      <div className="flex items-center justify-end gap-3">
        <Skeleton className="h-10 w-24" />
        <Skeleton className="h-10 w-32" />
      </div>
    </div>
  );
}

/** Small helper row for labelled switches */
function ToggleRow(props: {
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  const id = React.useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-1">
        <Label htmlFor={id}>{props.label}</Label>
        {props.description ? (
          <p className="text-xs text-muted-foreground">{props.description}</p>
        ) : null}
      </div>
      <Switch id={id} checked={props.checked} onCheckedChange={props.onCheckedChange} />
    </div>
  );
}

/** Inline switch with tiny label text */
function ToggleInline(props: {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  labelOn?: string;
  labelOff?: string;
}) {
  const id = React.useId();
  return (
    <div className="flex items-center gap-2">
      <Switch id={id} checked={props.checked} onCheckedChange={props.onCheckedChange} />
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {props.checked ? props.labelOn ?? "On" : props.labelOff ?? "Off"}
      </Label>
    </div>
  );
}
