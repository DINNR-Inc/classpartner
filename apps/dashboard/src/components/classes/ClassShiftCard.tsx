"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Pin, Archive, Trash2, ArrowRight, type LucideIcon } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import type { ClassItem } from "@/lib/classes/provider";
import { cn } from "@/lib/utils";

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
}: ClassShiftCardProps) {
  const router = useRouter();
  const [archiveDialogOpen, setArchiveDialogOpen] = React.useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);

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
      <div
        className={cn(
          "group relative w-full overflow-hidden rounded-2xl",
          "transition-all duration-300 ease-in-out hover:shadow-2xl hover:-translate-y-2",
          "h-[200px]"
        )}
        style={{
          background: `linear-gradient(to bottom,
            rgba(${accentRgb}, 0.75) 0%,
            rgba(${accentRgb}, 0.65) 50%,
            rgba(${accentRgb}, 0.55) 100%)`,
          boxShadow: `0 8px 24px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.08)`,
          isolation: "isolate",
        }}
      >

        {/* Content Container */}
        <div className="relative flex h-full flex-col justify-between p-4 text-card-foreground">
          {/* Top Section: Icon and Code (aligned horizontally on hover) */}
          <div className="flex items-center gap-2.5">
            {/* Icon - shifts left on hover */}
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full shrink-0 transition-all duration-500 ease-in-out group-hover:-translate-x-2"
              style={{
                backgroundColor: `rgba(255, 255, 255, 0.3)`,
                border: `2px solid rgba(255, 255, 255, 0.5)`,
              }}
            >
              <Icon className="h-4 w-4 text-white" />
            </div>

            {/* Class Code - slides in from right on hover */}
            <div className="overflow-hidden">
              <h3
                className="text-xl font-bold text-white opacity-0 translate-x-4 transition-all duration-500 ease-in-out group-hover:opacity-100 group-hover:translate-x-0"
              >
                {classItem.code}
              </h3>
            </div>
          </div>

          {/* Middle Section: Details (slides up on hover) */}
          <div className="space-y-1.5 transition-transform duration-500 ease-in-out group-hover:-translate-y-12 -translate-y-1">
            <div>
              <h3
                className="text-xl font-bold text-white group-hover:opacity-0 transition-opacity duration-300"
              >
                {classItem.code}
              </h3>
              <p className="text-sm text-white/80 line-clamp-1">{classItem.name}</p>
            </div>
            <div>
              <p className="text-xs text-white/70 leading-relaxed">
                {transcriptCount} {transcriptCount === 1 ? "session" : "sessions"}
                {lastActivity && ` • ${formatDistanceToNow(new Date(lastActivity), { addSuffix: true })}`}
              </p>
            </div>
          </div>

          {/* Bottom Section: Frosted Glass Bar (revealed on hover) */}
          <div className="absolute -bottom-20 left-0 right-0 opacity-0 transition-all duration-500 ease-in-out group-hover:bottom-0 group-hover:opacity-100">
            <div
              className="relative h-[60px] overflow-hidden rounded-b-2xl backdrop-blur-xl"
              style={{
                background: `linear-gradient(to bottom, rgba(255, 255, 255, 0.15) 0%, rgba(255, 255, 255, 0.1) 100%)`,
                boxShadow: `0 -1px 0 rgba(255, 255, 255, 0.2) inset, 0 8px 24px rgba(0, 0, 0, 0.2)`,
              }}
            >
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `linear-gradient(120deg, rgba(255,255,255,0.1), transparent, rgba(255,255,255,0.05))`,
                }}
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.12), transparent 32%), radial-gradient(circle at 78% 0%, rgba(255,255,255,0.08), transparent 28%)",
                }}
              />

              <div className="relative z-10 flex h-full items-center justify-between gap-2 px-4">
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-full hover:bg-white/10 transition-all duration-200"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onTogglePin(classItem.id);
                    }}
                    title={isPinned ? "Unpin" : "Pin"}
                  >
                    <Pin
                      className="h-3.5 w-3.5 text-white transition-all duration-200"
                      style={{
                        fill: isPinned ? 'white' : 'none',
                        color: 'white'
                      }}
                    />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-full hover:bg-white/10 transition-all duration-200"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setArchiveDialogOpen(true);
                    }}
                    title="Archive"
                  >
                    <Archive className="h-3.5 w-3.5 text-white transition-all duration-200" style={{ color: 'white' }} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-full hover:bg-destructive/20 hover:text-white transition-all duration-200"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDeleteDialogOpen(true);
                    }}
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-white transition-all duration-200" style={{ color: 'white' }} />
                  </Button>
                </div>

                <Button
                  size="default"
                  className="shadow-md font-semibold text-sm h-9 px-4"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.95)',
                    color: '#000',
                  }}
                  onClick={handleOpenClass}
                >
                  Open <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </div>
        </div>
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
    </>
  );
}
