"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Pin, Archive, Trash2, ArrowRight, Palette, type LucideIcon } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import type { ClassItem } from "@/lib/classes/provider";
import { cn } from "@/lib/utils";
import { AppearanceEditor } from "./AppearanceEditor";

interface ClassShiftCardProps {
  classItem: ClassItem;
  transcriptCount: number;
  lastActivity?: string;
  accentColor: string;
  accentRgb: string;
  Icon: LucideIcon;
  isPinned: boolean;
  onTogglePin: (id: string) => void;
  onArchive: (id: string, archive: boolean) => Promise<{ success: boolean; error?: string }>;
  onDelete: (id: string) => Promise<{ success: boolean; error?: string }>;
  onUpdateAppearance?: (id: string, color: string, rgb: string, icon: string) => void;
}

export function ClassShiftCard({
  classItem,
  transcriptCount,
  lastActivity,
  accentColor,
  accentRgb,
  Icon,
  isPinned,
  onTogglePin,
  onArchive,
  onDelete,
  onUpdateAppearance,
}: ClassShiftCardProps) {
  const router = useRouter();
  const [archiveDialogOpen, setArchiveDialogOpen] = React.useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [appearanceEditorOpen, setAppearanceEditorOpen] = React.useState(false);

  const handleOpenClass = () => {
    router.push(`/classes/workspace?classId=${classItem.id}`);
  };

  const handleArchive = async () => {
    const result = await onArchive(classItem.id, true);
    if (result.success) {
      setArchiveDialogOpen(false);
    }
  };

  const handleDelete = async () => {
    const result = await onDelete(classItem.id);
    if (result.success) {
      setDeleteDialogOpen(false);
    }
  };

  return (
    <>
      {/* Main Card Container */}
      <div
        className={cn(
          "group relative w-full overflow-hidden rounded-2xl cursor-pointer",
          "transition-all duration-300 ease-in-out hover:shadow-2xl hover:-translate-y-1",
          "h-[200px]",
          "bg-zinc-100 dark:bg-zinc-900",
          "border border-zinc-200/80 dark:border-zinc-800/80"
        )}
        onClick={handleOpenClass}
      >
        {/* Layer 1: Organic Flame Gradient - Idle state (bottom-right, straighter edge) */}
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-500 ease-out group-hover:opacity-0"
          style={{
            background: `
              linear-gradient(135deg, transparent 40%, rgba(${accentRgb}, 0.15) 60%, rgba(${accentRgb}, 0.4) 80%, rgba(${accentRgb}, 0.55) 100%),
              radial-gradient(ellipse 100% 120% at 100% 100%, rgba(${accentRgb}, 0.5) 0%, transparent 50%),
              radial-gradient(ellipse 80% 100% at 85% 90%, rgba(${accentRgb}, 0.35) 0%, transparent 45%),
              radial-gradient(ellipse 60% 80% at 95% 70%, rgba(${accentRgb}, 0.25) 0%, transparent 50%)
            `,
          }}
        />

        {/* Layer 2: Smooth Centered Gradient - Hover state */}
        <div
          className="absolute inset-0 pointer-events-none opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100"
          style={{
            background: `
              radial-gradient(ellipse 160% 140% at 50% 50%, 
                rgba(${accentRgb}, 0.45) 0%, 
                rgba(${accentRgb}, 0.3) 25%,
                rgba(${accentRgb}, 0.15) 45%,
                transparent 70%)
            `,
          }}
        />

        {/* Layer 3: Frosted glass blur overlay */}
        <div
          className="absolute inset-0 pointer-events-none backdrop-blur-[20px]"
        />

        {/* Content Container */}
        <div className="relative z-10 flex h-full flex-col p-5">
          {/* Top Section: Icon + Action Buttons */}
          <div className="flex items-start justify-between">
            {/* Icon */}
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl shrink-0 transition-all duration-300"
              style={{
                backgroundColor: `rgba(${accentRgb}, 0.12)`,
                border: `1px solid rgba(${accentRgb}, 0.2)`,
              }}
            >
              <Icon className="h-6 w-6" style={{ color: accentColor }} />
            </div>

            {/* Action Buttons - Top Right */}
            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-lg hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60 transition-colors"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setAppearanceEditorOpen(true);
                }}
                title="Edit appearance"
              >
                <Palette className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-lg hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60 transition-colors"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onTogglePin(classItem.id);
                }}
                title={isPinned ? "Unpin" : "Pin"}
              >
                <Pin
                  className="h-4 w-4 text-zinc-500 dark:text-zinc-400"
                  style={{ fill: isPinned ? 'currentColor' : 'none' }}
                />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-lg hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60 transition-colors"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setArchiveDialogOpen(true);
                }}
                title="Archive"
              >
                <Archive className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 rounded-lg hover:bg-destructive/15 transition-colors"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDeleteDialogOpen(true);
                }}
                title="Delete"
              >
                <Trash2 className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
              </Button>
            </div>
          </div>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Bottom Section: Text Content + Arrow */}
          <div className="flex items-end justify-between">
            {/* Text Content */}
            <div className="space-y-1">
              <h3
                className="text-2xl font-semibold tracking-tight"
                style={{
                  fontFamily: '"Work Sans", sans-serif',
                  color: accentColor
                }}
              >
                {classItem.code}
              </h3>
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300 line-clamp-1">
                {classItem.name}
              </p>
              <p className="text-xs uppercase tracking-widest pt-0.5 font-medium text-zinc-500 dark:text-zinc-500">
                {transcriptCount} {transcriptCount === 1 ? "session" : "sessions"}
                {lastActivity && ` · ${formatDistanceToNow(new Date(lastActivity), { addSuffix: true })}`}
              </p>
            </div>

            {/* Arrow Button - Bottom Right (animated on hover) */}
            <div
              className="translate-x-4 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 transition-all duration-300 ease-out"
            >
              <Button
                variant="ghost"
                size="icon"
                className="h-10 w-10 rounded-xl transition-all duration-200 hover:scale-110"
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenClass();
                }}
              >
                <ArrowRight className="h-5 w-5" style={{ color: accentColor }} />
              </Button>
            </div>
          </div>
        </div>

        {/* Hover Overlay - Subtle effect on hover */}
        <div
          className="absolute inset-0 bg-black/0 group-hover:bg-black/[0.02] dark:group-hover:bg-white/[0.02] transition-colors duration-300 pointer-events-none"
        />
      </div>

      {/* Archive Dialog */}
      <AlertDialog open={archiveDialogOpen} onOpenChange={setArchiveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive this class?</AlertDialogTitle>
            <AlertDialogDescription>
              Archived classes are moved to the archive tab and become read-only. You can unarchive them later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleArchive}>Archive</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">Delete this class?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the class and all associated data, including notes and transcriptions.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Appearance Editor */}
      <AppearanceEditor
        isOpen={appearanceEditorOpen}
        onClose={() => setAppearanceEditorOpen(false)}
        onSave={(color, rgb, iconName) => {
          onUpdateAppearance?.(classItem.id, color, rgb, iconName);
        }}
        classCode={classItem.code}
        className={classItem.name}
        currentColor={accentColor}
        currentRgb={accentRgb}
        currentIcon={classItem.icon || "GraduationCap"}
      />
    </>
  );
}
