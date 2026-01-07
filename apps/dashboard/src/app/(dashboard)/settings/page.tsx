"use client";

import * as React from "react";
import Color from "color";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
import { cn } from "@/lib/utils";
import {
  Palette,
  Globe,
  User,
  Shield,
  Zap,
  Clock,
  Monitor,
  Key,
  Bell,
  Database,
  Sun,
  Moon,
  Laptop,
} from "lucide-react";

// Types and constants
const HEX_COLOR_REGEX = /^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;

type SettingsSection = {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  category: "app" | "personal";
};

const SETTINGS_SECTIONS: SettingsSection[] = [
  // App Settings
  { id: "appearance", label: "Appearance", icon: Palette, category: "app" },
  { id: "preferences", label: "Preferences", icon: Globe, category: "app" },
  { id: "audio", label: "Audio & Input", icon: Monitor, category: "app" },
  { id: "notifications", label: "Notifications", icon: Bell, category: "app" },
  // Personal Settings
  { id: "profile", label: "Profile", icon: User, category: "personal" },
  { id: "privacy", label: "Privacy", icon: Shield, category: "personal" },
  { id: "shortcuts", label: "Shortcuts", icon: Zap, category: "personal" },
  { id: "data", label: "Data & Storage", icon: Database, category: "personal" },
];

export default function SettingsPage() {
  const { settings, updateSettings, isLoading } = useSettings();
  const [isMounted, setIsMounted] = React.useState(false);
  const [activeSection, setActiveSection] = React.useState("appearance");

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

  const handleCustomColorChange = React.useCallback(
    (value: unknown) => {
      const rgba = value as number[];
      if (Array.isArray(rgba) && rgba.length >= 3) {
        const hex = Color.rgb(rgba[0], rgba[1], rgba[2]).hex();
        update("accentHex", hex);
      }
    },
    [update]
  );

  // Prevent hydration mismatch and wait for settings to load
  if (!isMounted || isLoading) {
    return null;
  }

  const appSections = SETTINGS_SECTIONS.filter((s) => s.category === "app");
  const personalSections = SETTINGS_SECTIONS.filter((s) => s.category === "personal");
  const currentSection = SETTINGS_SECTIONS.find((s) => s.id === activeSection);

  return (
    <div className="flex flex-1 h-full overflow-hidden -m-4 -mt-3">
      {/* Settings Sidebar */}
      <aside className="w-56 border-r border-border bg-background/50 flex flex-col overflow-y-auto shrink-0">
        {/* Navigation */}
        <nav className="flex-1 px-2 py-4 space-y-6">
          {/* App Settings Section */}
          <div>
            <h2 className="px-3 mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              App
            </h2>
            <ul className="space-y-0.5">
              {appSections.map((section) => {
                const Icon = section.icon;
                const isActive = activeSection === section.id;
                return (
                  <li key={section.id}>
                    <button
                      onClick={() => setActiveSection(section.id)}
                      className={cn(
                        "w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg transition-colors",
                        isActive
                          ? "bg-accent text-accent-foreground font-medium"
                          : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                      )}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{section.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Personal Settings Section */}
          <div>
            <h2 className="px-3 mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Personal
            </h2>
            <ul className="space-y-0.5">
              {personalSections.map((section) => {
                const Icon = section.icon;
                const isActive = activeSection === section.id;
                return (
                  <li key={section.id}>
                    <button
                      onClick={() => setActiveSection(section.id)}
                      className={cn(
                        "w-full flex items-center gap-3 px-3 py-2 text-sm rounded-lg transition-colors",
                        isActive
                          ? "bg-accent text-accent-foreground font-medium"
                          : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                      )}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{section.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto flex justify-center">
        <div className="w-full max-w-2xl px-8 py-6">
          {/* Section Header */}
          <div className="mb-8">
            <h2
              className="text-2xl font-normal tracking-tight"
              style={{ fontFamily: '"Work Sans", sans-serif' }}
            >
              {currentSection?.label}
            </h2>
          </div>

          {/* Section Content */}
          {activeSection === "appearance" && (
            <AppearanceSection
              settings={settings}
              update={update}
              accentPreview={accentPreview}
              isAccentHexValid={isAccentHexValid}
              handleCustomColorChange={handleCustomColorChange}
            />
          )}

          {activeSection === "preferences" && (
            <PreferencesSection settings={settings} update={update} />
          )}

          {activeSection === "audio" && (
            <AudioSection settings={settings} update={update} />
          )}

          {activeSection === "notifications" && <NotificationsSection />}

          {activeSection === "profile" && <ProfileSection />}

          {activeSection === "privacy" && (
            <PrivacySection settings={settings} update={update} />
          )}

          {activeSection === "shortcuts" && <ShortcutsSection />}

          {activeSection === "data" && <DataSection />}
        </div>
      </main>
    </div>
  );
}

// ============= Section Components =============

type SectionProps = {
  settings: ReturnType<typeof useSettings>["settings"];
  update: <K extends keyof ReturnType<typeof useSettings>["settings"]>(
    key: K,
    value: ReturnType<typeof useSettings>["settings"][K]
  ) => void;
};

// Appearance Section
function AppearanceSection({
  settings,
  update,
  accentPreview,
  isAccentHexValid,
  handleCustomColorChange,
}: SectionProps & {
  accentPreview: string;
  isAccentHexValid: boolean;
  handleCustomColorChange: (value: unknown) => void;
}) {
  return (
    <div className="space-y-6">
      {/* Theme Selection */}
      <div className="space-y-3">
        <Label className="text-sm font-medium">Theme</Label>
        <div className="flex gap-2">
          {(["light", "dark", "system"] as const).map((theme) => {
            const icons = {
              light: Sun,
              dark: Moon,
              system: Laptop,
            };
            const Icon = icons[theme];
            const isActive = settings.theme === theme;
            return (
              <Button
                key={theme}
                variant={isActive ? "default" : "outline"}
                size="sm"
                onClick={() => update("theme", theme)}
                className={cn(
                  "flex items-center gap-2 capitalize px-4",
                  isActive && "ring-2 ring-primary/20"
                )}
              >
                <Icon className="w-4 h-4" />
                {theme}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Accent Color */}
      <div className="space-y-3 pt-4 border-t border-border">
        <div>
          <Label className="text-sm font-medium">Accent colour</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Pick a custom colour or enter a HEX value.
          </p>
        </div>
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-lg shrink-0 border border-border shadow-sm"
              style={{ backgroundColor: accentPreview }}
            />
            <Input
              value={settings.accentHex}
              onChange={(e) => update("accentHex", e.target.value)}
              placeholder="#3B82F6"
              className="font-mono text-sm h-10 rounded-lg max-w-[140px]"
              maxLength={7}
            />
          </div>
          {!isAccentHexValid && (
            <p className="text-xs text-destructive">
              Enter a valid hex colour such as #3b82f6.
            </p>
          )}
          <div className="pt-2">
            <ColorPicker
              defaultValue={accentPreview}
              onChange={
                handleCustomColorChange as (value: Parameters<typeof Color.rgb>[0]) => void
              }
              className="gap-3"
            >
              <ColorPickerSelection className="h-28 rounded-lg" />
              <ColorPickerHue className="mt-2" />
            </ColorPicker>
          </div>
        </div>
      </div>

      {/* Transparency */}
      <div className="space-y-3 pt-4 border-t border-border">
        <div>
          <Label className="text-sm font-medium">Window transparency</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Adjust how transparent the overlay window appears.{" "}
            <span className="font-medium">
              {Math.round((settings.transparency / 50) * 100)}%
            </span>
          </p>
        </div>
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
          className="w-full max-w-sm"
        />
      </div>
    </div>
  );
}

// Preferences Section
function PreferencesSection({ settings, update }: SectionProps) {
  return (
    <div className="space-y-6">
      {/* Language */}
      <div className="space-y-3">
        <div>
          <Label className="text-sm font-medium">Language</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Applies after restart in some views.
          </p>
        </div>
        <Select
          value={settings.language}
          onValueChange={(v: "en" | "fr" | "de" | "es") => update("language", v)}
        >
          <SelectTrigger className="w-full max-w-xs rounded-lg">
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

      {/* Time Format */}
      <div className="space-y-3 pt-4 border-t border-border">
        <div>
          <Label className="text-sm font-medium">Time format</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Choose between 12-hour and 24-hour format.
          </p>
        </div>
        <Select
          value={settings.timeFormat}
          onValueChange={(v: "12h" | "24h") => update("timeFormat", v)}
        >
          <SelectTrigger className="w-full max-w-xs rounded-lg">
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
  );
}

// Audio Section
function AudioSection({ settings, update }: SectionProps) {
  return (
    <div className="space-y-6">
      {/* Audio Mode */}
      <div className="space-y-3">
        <div>
          <Label className="text-sm font-medium">Audio capture mode</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Choose how audio is captured for transcription.
          </p>
        </div>
        <Select
          value={settings.audioMode || "microphone"}
          onValueChange={(v: "system" | "microphone") => update("audioMode", v)}
        >
          <SelectTrigger className="w-full max-w-xs rounded-lg">
            <SelectValue placeholder="Select audio mode" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Audio Mode</SelectLabel>
              <SelectItem value="microphone">Microphone</SelectItem>
              <SelectItem value="system">System Audio</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

// Notifications Section (Placeholder)
function NotificationsSection() {
  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-border bg-muted/30 p-6 text-center">
        <Bell className="w-10 h-10 mx-auto text-muted-foreground/50 mb-3" />
        <p className="text-sm text-muted-foreground">
          Notification settings coming soon.
        </p>
      </div>
    </div>
  );
}

// Profile Section (Placeholder)
function ProfileSection() {
  return (
    <div className="space-y-6">
      {/* Avatar placeholder */}
      <div className="space-y-3">
        <Label className="text-sm font-medium">Avatar</Label>
        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xl font-semibold">
          U
        </div>
      </div>

      {/* Name fields */}
      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border">
        <div className="space-y-2">
          <Label className="text-sm font-medium">First name</Label>
          <Input placeholder="First name" className="rounded-lg" />
        </div>
        <div className="space-y-2">
          <Label className="text-sm font-medium">Last name</Label>
          <Input placeholder="Last name" className="rounded-lg" />
        </div>
      </div>

      <Button variant="outline" size="sm" className="mt-4">
        Save
      </Button>
    </div>
  );
}

// Privacy Section
function PrivacySection({ settings, update }: SectionProps) {
  return (
    <div className="space-y-6">
      {/* Analytics */}
      <div className="flex items-center justify-between py-3">
        <div className="flex-1 pr-4">
          <Label className="text-sm font-medium">Usage analytics</Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            Helps improve the app. No transcripts or personal content are collected.
          </p>
        </div>
        <Switch
          checked={settings.analyticsOptIn}
          onCheckedChange={(v) => update("analyticsOptIn", v)}
        />
      </div>
    </div>
  );
}

// Shortcuts Section (Placeholder)
function ShortcutsSection() {
  const shortcuts = [
    { action: "Toggle overlay", keys: "⌘ + Shift + O" },
    { action: "Start/Stop recording", keys: "⌘ + R" },
    { action: "Open settings", keys: "⌘ + ," },
    { action: "Quick search", keys: "⌘ + K" },
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Keyboard shortcuts for quick access.
      </p>
      <div className="space-y-2">
        {shortcuts.map((shortcut) => (
          <div
            key={shortcut.action}
            className="flex items-center justify-between py-3 border-b border-border last:border-0"
          >
            <span className="text-sm">{shortcut.action}</span>
            <kbd className="px-2 py-1 text-xs font-mono bg-muted rounded-md border border-border">
              {shortcut.keys}
            </kbd>
          </div>
        ))}
      </div>
    </div>
  );
}

// Data Section (Placeholder)
function DataSection() {
  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-border bg-muted/30 p-6 text-center">
        <Database className="w-10 h-10 mx-auto text-muted-foreground/50 mb-3" />
        <p className="text-sm text-muted-foreground">
          Data & storage management coming soon.
        </p>
      </div>
    </div>
  );
}
