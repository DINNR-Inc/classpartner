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
          "h-[240px]"
        )}
        style={{
          background: `linear-gradient(to bottom, rgba(${accentRgb}, 0.5) 0%, rgba(${accentRgb}, 0.4) 60%, rgba(${accentRgb}, 0.25) 100%)`,
          boxShadow: `0 14px 32px rgba(${accentRgb}, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.08)`,
          isolation: "isolate",
        }}
      >

        {/* Content Container */}
        <div className="relative flex h-full flex-col justify-between p-5 text-card-foreground">
          {/* Top Section: Icon and Code (aligned horizontally on hover) */}
          <div className="flex items-center gap-3">
            {/* Icon - shifts left on hover */}
            <div
              className="flex h-10 w-10 items-center justify-center rounded-full shrink-0 transition-all duration-500 ease-in-out group-hover:-translate-x-2"
              style={{
                backgroundColor: `rgba(255, 255, 255, 0.3)`,
                border: `2px solid rgba(255, 255, 255, 0.5)`,
              }}
            >
              <Icon className="h-5 w-5 text-white" />
            </div>

            {/* Class Code - slides in from right on hover */}
            <div className="overflow-hidden">
              <h3
                className="text-2xl font-bold text-white opacity-0 translate-x-4 transition-all duration-500 ease-in-out group-hover:opacity-100 group-hover:translate-x-0"
              >
                {classItem.code}
              </h3>
            </div>
          </div>

          {/* Middle Section: Details (slides up on hover) */}
          <div className="space-y-2 transition-transform duration-500 ease-in-out group-hover:-translate-y-16 -translate-y-2">
            <div>
              <h3
                className="text-2xl font-bold text-white group-hover:opacity-0 transition-opacity duration-300"
              >
                {classItem.code}
              </h3>
              <p className="text-sm text-white/80 line-clamp-1">{classItem.name}</p>
            </div>
            <div>
              <p className="text-sm text-white/70 leading-relaxed">
                {transcriptCount} {transcriptCount === 1 ? "session" : "sessions"}
                {lastActivity && ` • ${formatDistanceToNow(new Date(lastActivity), { addSuffix: true })}`}
              </p>
            </div>
          </div>

          {/* Bottom Section: Dark Box (revealed on hover) */}
          <div className="absolute -bottom-20 left-0 right-0 opacity-0 transition-all duration-500 ease-in-out group-hover:bottom-0 group-hover:opacity-100">
            <div
              className="relative h-[70px] overflow-hidden rounded-b-2xl border border-white/10 bg-black/55 backdrop-blur-2xl backdrop-saturate-150 shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
              style={{
                background: "linear-gradient(145deg, rgba(10,10,12,0.85), rgba(10,10,12,0.65))",
                boxShadow: `0 24px 50px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(${accentRgb}, 0.14)`,
              }}
            >
              <div
                className="pointer-events-none absolute inset-0 opacity-90"
                style={{
                  background: `linear-gradient(120deg, rgba(${accentRgb}, 0.12), rgba(255,255,255,0.08), rgba(${accentRgb}, 0.08))`,
                }}
              />
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background: "radial-gradient(circle at 20% 20%, rgba(255,255,255,0.12), transparent 32%), radial-gradient(circle at 78% 0%, rgba(255,255,255,0.08), transparent 28%), radial-gradient(circle at 50% 110%, rgba(255,255,255,0.06), transparent 35%)",
                }}
              />
              <div className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/45 to-transparent" />

              <div className="relative z-10 flex h-full items-center justify-between gap-2 px-5">
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 rounded-full hover:bg-white/10 transition-all duration-200"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      onTogglePin(classItem.id);
                    }}
                    title={isPinned ? "Unpin" : "Pin"}
                  >
                    <Pin
                      className="h-4 w-4 text-white transition-all duration-200"
                      style={{
                        fill: isPinned ? 'white' : 'none',
                        color: 'white'
                      }}
                    />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 rounded-full hover:bg-white/10 transition-all duration-200"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setArchiveDialogOpen(true);
                    }}
                    title="Archive"
                  >
                    <Archive className="h-4 w-4 text-white transition-all duration-200" style={{ color: 'white' }} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 rounded-full hover:bg-destructive/20 hover:text-white transition-all duration-200"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDeleteDialogOpen(true);
                    }}
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4 text-white transition-all duration-200" style={{ color: 'white' }} />
                  </Button>
                </div>

                <Button
                  size="lg"
                  className="shadow-md font-semibold"
                  style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.95)',
                    color: '#000',
                  }}
                  onClick={handleOpenClass}
                >
                  Open <ArrowRight className="ml-2 h-4 w-4" />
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
