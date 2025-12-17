"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Color from "color";
import {
    X, Check, Plus,
    // School icons
    GraduationCap, BookOpen, Beaker, Calculator, Globe, Microscope, Brain, PenTool, Library, ScrollText,
    // Work icons
    Briefcase, Building2, Presentation, Target, TrendingUp, Users, FolderKanban, ClipboardList, Lightbulb, Rocket,
    // Leisure icons
    Palette, Music, Gamepad2, Camera, Heart, Coffee, Dumbbell, Plane,
    // Tech icons
    Code, Monitor, Cpu, Wifi, Database, Terminal,
    type LucideIcon
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
    ColorPicker,
    ColorPickerSelection,
    ColorPickerHue,
} from "@/components/kibo-ui/color-picker";

// Curated predefined color palette
const COLOR_OPTIONS = [
    { name: "Sapphire", color: "#3B82F6", rgb: "59, 130, 246" },
    { name: "Teal", color: "#14B8A6", rgb: "20, 184, 166" },
    { name: "Crimson", color: "#DC2626", rgb: "220, 38, 38" },
    { name: "Orange", color: "#F97316", rgb: "249, 115, 22" },
    { name: "Fuchsia", color: "#D946EF", rgb: "217, 70, 239" },
    { name: "Slate", color: "#64748B", rgb: "100, 116, 139" },
];

// Helper to convert hex color to RGB string
function hexToRgb(hex: string): string {
    try {
        const color = Color(hex);
        const rgb = color.rgb().array();
        return `${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}`;
    } catch {
        return "59, 130, 246"; // Default to Sapphire
    }
}

// Icon options organized by category
const ICON_OPTIONS: { name: string; icon: LucideIcon; category: string }[] = [
    // School
    { name: "GraduationCap", icon: GraduationCap, category: "School" },
    { name: "BookOpen", icon: BookOpen, category: "School" },
    { name: "Beaker", icon: Beaker, category: "School" },
    { name: "Calculator", icon: Calculator, category: "School" },
    { name: "Globe", icon: Globe, category: "School" },
    { name: "Microscope", icon: Microscope, category: "School" },
    { name: "Brain", icon: Brain, category: "School" },
    { name: "PenTool", icon: PenTool, category: "School" },
    { name: "Library", icon: Library, category: "School" },
    { name: "ScrollText", icon: ScrollText, category: "School" },
    // Work
    { name: "Briefcase", icon: Briefcase, category: "Work" },
    { name: "Building2", icon: Building2, category: "Work" },
    { name: "Presentation", icon: Presentation, category: "Work" },
    { name: "Target", icon: Target, category: "Work" },
    { name: "TrendingUp", icon: TrendingUp, category: "Work" },
    { name: "Users", icon: Users, category: "Work" },
    { name: "FolderKanban", icon: FolderKanban, category: "Work" },
    { name: "ClipboardList", icon: ClipboardList, category: "Work" },
    { name: "Lightbulb", icon: Lightbulb, category: "Work" },
    { name: "Rocket", icon: Rocket, category: "Work" },
    // Leisure
    { name: "Palette", icon: Palette, category: "Leisure" },
    { name: "Music", icon: Music, category: "Leisure" },
    { name: "Gamepad2", icon: Gamepad2, category: "Leisure" },
    { name: "Camera", icon: Camera, category: "Leisure" },
    { name: "Heart", icon: Heart, category: "Leisure" },
    { name: "Coffee", icon: Coffee, category: "Leisure" },
    { name: "Dumbbell", icon: Dumbbell, category: "Leisure" },
    { name: "Plane", icon: Plane, category: "Leisure" },
    // Tech
    { name: "Code", icon: Code, category: "Tech" },
    { name: "Monitor", icon: Monitor, category: "Tech" },
    { name: "Cpu", icon: Cpu, category: "Tech" },
    { name: "Wifi", icon: Wifi, category: "Tech" },
    { name: "Database", icon: Database, category: "Tech" },
    { name: "Terminal", icon: Terminal, category: "Tech" },
];

// Helper to get icon component from name
export function getIconByName(name: string): LucideIcon {
    const found = ICON_OPTIONS.find(opt => opt.name === name);
    return found?.icon ?? GraduationCap;
}

interface AppearanceEditorProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (color: string, rgb: string, iconName: string) => void;
    classCode: string;
    className: string;
    currentColor: string;
    currentRgb: string;
    currentIcon: string;
}

export function AppearanceEditor({
    isOpen,
    onClose,
    onSave,
    classCode,
    className,
    currentColor,
    currentRgb,
    currentIcon,
}: AppearanceEditorProps) {
    const [selectedColor, setSelectedColor] = React.useState(currentColor);
    const [selectedRgb, setSelectedRgb] = React.useState(currentRgb);
    const [selectedIcon, setSelectedIcon] = React.useState(currentIcon || "GraduationCap");
    const [mounted, setMounted] = React.useState(false);
    const [animateIn, setAnimateIn] = React.useState(false);
    const [activeTab, setActiveTab] = React.useState<"color" | "icon">("color");
    const [showCustomPicker, setShowCustomPicker] = React.useState(false);

    React.useEffect(() => {
        setMounted(true);
    }, []);

    React.useEffect(() => {
        if (isOpen) {
            // Small delay for animation
            requestAnimationFrame(() => {
                setAnimateIn(true);
            });
            // Prevent body scroll
            document.body.style.overflow = "hidden";
        } else {
            setAnimateIn(false);
            document.body.style.overflow = "";
        }

        return () => {
            document.body.style.overflow = "";
        };
    }, [isOpen]);

    React.useEffect(() => {
        // Reset selection when opening
        if (isOpen) {
            setSelectedColor(currentColor);
            setSelectedRgb(currentRgb);
            setSelectedIcon(currentIcon || "GraduationCap");
            setActiveTab("color");
            setShowCustomPicker(false);
        }
    }, [isOpen, currentColor, currentRgb, currentIcon]);

    // State for hex input field
    const [hexInput, setHexInput] = React.useState(currentColor);

    // Sync hexInput when selectedColor changes
    React.useEffect(() => {
        setHexInput(selectedColor);
    }, [selectedColor]);

    const handleCustomColorChange = React.useCallback((value: unknown) => {
        // value is [r, g, b, a] array from the color picker
        const rgba = value as number[];
        if (Array.isArray(rgba) && rgba.length >= 3) {
            const hex = Color.rgb(rgba[0], rgba[1], rgba[2]).hex();
            const rgb = `${Math.round(rgba[0])}, ${Math.round(rgba[1])}, ${Math.round(rgba[2])}`;
            setSelectedColor(hex);
            setSelectedRgb(rgb);
        }
    }, []);

    const handleHexInputChange = React.useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        let value = e.target.value;
        // Ensure it starts with #
        if (!value.startsWith('#')) {
            value = '#' + value;
        }
        setHexInput(value);

        // Only update if it's a valid hex color
        if (/^#[0-9A-Fa-f]{6}$/.test(value)) {
            try {
                const color = Color(value);
                const rgb = color.rgb().array();
                setSelectedColor(value.toUpperCase());
                setSelectedRgb(`${Math.round(rgb[0])}, ${Math.round(rgb[1])}, ${Math.round(rgb[2])}`);
            } catch {
                // Invalid color, don't update
            }
        }
    }, []);

    const handleSave = () => {
        onSave(selectedColor, selectedRgb, selectedIcon);
        onClose();
    };

    const handleBackdropClick = (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) {
            onClose();
        }
    };

    if (!mounted || !isOpen) return null;

    return createPortal(
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center"
            onClick={handleBackdropClick}
        >
            {/* Blurred Backdrop - Appears immediately */}
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-md"
            />

            {/* Content Container */}
            <div
                className={cn(
                    "relative flex items-center gap-8 transition-all duration-500 ease-out",
                    animateIn ? "scale-100 opacity-100" : "scale-95 opacity-0"
                )}
            >
                {/* Preview Card */}
                <div
                    className={cn(
                        "relative w-[320px] h-[200px] overflow-hidden rounded-2xl cursor-default",
                        "bg-zinc-100 dark:bg-zinc-900",
                        "border border-zinc-200/80 dark:border-zinc-800/80",
                        "shadow-2xl",
                        "transition-all duration-300"
                    )}
                >
                    {/* Gradient Layer */}
                    <div
                        className="absolute inset-0 pointer-events-none transition-all duration-300"
                        style={{
                            background: `
                radial-gradient(ellipse 160% 140% at 50% 50%, 
                  rgba(${selectedRgb}, 0.45) 0%, 
                  rgba(${selectedRgb}, 0.3) 25%,
                  rgba(${selectedRgb}, 0.15) 45%,
                  transparent 70%)
              `,
                        }}
                    />

                    {/* Frosted glass blur overlay */}
                    <div className="absolute inset-0 pointer-events-none backdrop-blur-[20px]" />

                    {/* Content */}
                    <div className="relative z-10 flex h-full flex-col p-5">
                        {/* Icon */}
                        {(() => {
                            const SelectedIcon = getIconByName(selectedIcon);
                            return (
                                <div
                                    className="flex h-14 w-14 items-center justify-center rounded-2xl shrink-0 transition-all duration-300"
                                    style={{
                                        backgroundColor: `rgba(${selectedRgb}, 0.12)`,
                                        border: `1px solid rgba(${selectedRgb}, 0.2)`,
                                    }}
                                >
                                    <SelectedIcon className="h-6 w-6" style={{ color: selectedColor }} />
                                </div>
                            );
                        })()}

                        <div className="flex-1" />

                        {/* Text */}
                        <div className="space-y-1">
                            <h3
                                className="text-2xl font-semibold tracking-tight"
                                style={{
                                    fontFamily: '"Work Sans", sans-serif',
                                    color: selectedColor,
                                }}
                            >
                                {classCode}
                            </h3>
                            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300 line-clamp-1">
                                {className}
                            </p>
                            <p className="text-xs uppercase tracking-widest pt-0.5 font-medium text-zinc-500">
                                Preview
                            </p>
                        </div>
                    </div>
                </div>

                {/* Appearance Picker Panel */}
                <div
                    className={cn(
                        "bg-zinc-100 dark:bg-zinc-900 rounded-2xl p-6 shadow-2xl",
                        "border border-zinc-200/80 dark:border-zinc-800/80",
                        "w-[380px] max-h-[480px] flex flex-col"
                    )}
                >
                    {/* Header */}
                    <div className="flex items-center justify-between mb-4">
                        <h2
                            className="text-xl font-semibold text-zinc-900 dark:text-white"
                            style={{ fontFamily: '"Work Sans", sans-serif' }}
                        >
                            Customize Appearance
                        </h2>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg"
                            onClick={onClose}
                        >
                            <X className="h-4 w-4" />
                        </Button>
                    </div>

                    {/* Tabs */}
                    <div className="flex gap-1 mb-4 p-1 rounded-xl bg-zinc-200/60 dark:bg-zinc-800/60">
                        <button
                            className={cn(
                                "flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all",
                                activeTab === "color"
                                    ? "bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm"
                                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                            )}
                            onClick={() => setActiveTab("color")}
                        >
                            Color
                        </button>
                        <button
                            className={cn(
                                "flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all",
                                activeTab === "icon"
                                    ? "bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm"
                                    : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                            )}
                            onClick={() => setActiveTab("icon")}
                        >
                            Icon
                        </button>
                    </div>

                    {/* Content */}
                    <div className={cn(
                        "flex-1 min-h-0 px-2 py-1",
                        // Use overflow-visible for custom picker to allow dragging
                        showCustomPicker && activeTab === "color" ? "overflow-visible" : "overflow-y-auto"
                    )}>
                        {activeTab === "color" ? (
                            <>
                                {!showCustomPicker ? (
                                    <>
                                        {/* Predefined Color Grid */}
                                        <div className="flex items-center gap-2 mb-4">
                                            {COLOR_OPTIONS.map((option) => (
                                                <button
                                                    key={option.color}
                                                    className={cn(
                                                        "relative w-12 h-12 rounded-xl transition-all duration-200",
                                                        "hover:scale-105 hover:shadow-lg",
                                                        "focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-zinc-100 dark:focus:ring-offset-zinc-900",
                                                        selectedColor === option.color && "ring-2 ring-white scale-105 shadow-lg"
                                                    )}
                                                    style={{
                                                        backgroundColor: option.color,
                                                        boxShadow: selectedColor === option.color
                                                            ? `0 0 20px ${option.color}60`
                                                            : undefined,
                                                    }}
                                                    onClick={() => {
                                                        setSelectedColor(option.color);
                                                        setSelectedRgb(option.rgb);
                                                    }}
                                                    title={option.name}
                                                >
                                                    {selectedColor === option.color && (
                                                        <Check className="absolute inset-0 m-auto h-5 w-5 text-white drop-shadow-md" />
                                                    )}
                                                </button>
                                            ))}
                                        </div>

                                        {/* Custom Color Button */}
                                        <button
                                            className={cn(
                                                "w-full p-3 rounded-xl border-2 border-dashed transition-all duration-200",
                                                "border-zinc-300 dark:border-zinc-700",
                                                "hover:border-zinc-400 dark:hover:border-zinc-600",
                                                "flex items-center justify-center gap-2 text-sm font-medium",
                                                "text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                                            )}
                                            onClick={() => setShowCustomPicker(true)}
                                        >
                                            <Plus className="h-4 w-4" />
                                            Custom Color
                                        </button>

                                        {/* Selected Color Info */}
                                        <div className="mt-4 p-3 rounded-xl bg-zinc-200/50 dark:bg-zinc-800/50">
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className="w-8 h-8 rounded-lg"
                                                    style={{ backgroundColor: selectedColor }}
                                                />
                                                <div>
                                                    <p className="text-sm font-medium text-zinc-900 dark:text-white">
                                                        {COLOR_OPTIONS.find((c) => c.color === selectedColor)?.name || "Custom"}
                                                    </p>
                                                    <p className="text-xs text-zinc-500">{selectedColor}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        {/* Hex Input */}
                                        <div className="mb-4">
                                            <label className="text-xs font-medium text-zinc-500 uppercase tracking-wider mb-2 block">
                                                Hex Color
                                            </label>
                                            <div className="flex items-center gap-2">
                                                <div
                                                    className="w-10 h-10 rounded-lg shrink-0 border border-zinc-300 dark:border-zinc-700"
                                                    style={{ backgroundColor: selectedColor }}
                                                />
                                                <Input
                                                    value={hexInput}
                                                    onChange={handleHexInputChange}
                                                    placeholder="#3B82F6"
                                                    className="font-mono text-sm h-10"
                                                    maxLength={7}
                                                />
                                            </div>
                                        </div>

                                        {/* Custom Color Picker */}
                                        <div className="p-2 -mx-2 overflow-visible">
                                            <ColorPicker
                                                key={showCustomPicker ? 'open' : 'closed'}
                                                defaultValue={selectedColor}
                                                onChange={handleCustomColorChange as (value: Parameters<typeof Color.rgb>[0]) => void}
                                                className="gap-3"
                                            >
                                                <ColorPickerSelection className="h-32 rounded-xl" />
                                                <ColorPickerHue className="mt-2" />
                                            </ColorPicker>
                                        </div>

                                        {/* Back Button */}
                                        <div className="mt-4 flex justify-end">
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => setShowCustomPicker(false)}
                                                className="text-xs"
                                            >
                                                ← Back to presets
                                            </Button>
                                        </div>
                                    </>
                                )}
                            </>
                        ) : (
                            <>
                                {/* Icon Categories */}
                                {["School", "Work", "Tech", "Leisure"].map((category) => (
                                    <div key={category} className="mb-4">
                                        <p className="text-xs font-medium text-zinc-500 uppercase tracking-wider mb-2">
                                            {category}
                                        </p>
                                        <div className="grid grid-cols-6 gap-2">
                                            {ICON_OPTIONS.filter(opt => opt.category === category).map((option) => {
                                                const IconComponent = option.icon;
                                                return (
                                                    <button
                                                        key={option.name}
                                                        className={cn(
                                                            "relative w-10 h-10 rounded-xl transition-all duration-200 flex items-center justify-center",
                                                            "hover:bg-zinc-200 dark:hover:bg-zinc-800",
                                                            "focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-zinc-100 dark:focus:ring-offset-zinc-900",
                                                            selectedIcon === option.name
                                                                ? "bg-zinc-200 dark:bg-zinc-700 ring-2 ring-zinc-400 dark:ring-zinc-500"
                                                                : "bg-zinc-100 dark:bg-zinc-900"
                                                        )}
                                                        onClick={() => setSelectedIcon(option.name)}
                                                        title={option.name}
                                                    >
                                                        <IconComponent
                                                            className="h-5 w-5"
                                                            style={{
                                                                color: selectedIcon === option.name ? selectedColor : undefined
                                                            }}
                                                        />
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ))}
                            </>
                        )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-3 mt-4 pt-4 border-t border-zinc-200/80 dark:border-zinc-800/80">
                        <Button
                            variant="outline"
                            className="flex-1"
                            onClick={onClose}
                        >
                            Cancel
                        </Button>
                        <Button
                            className="flex-1"
                            style={{
                                backgroundColor: selectedColor,
                                color: "white",
                            }}
                            onClick={handleSave}
                        >
                            Save
                        </Button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
}
