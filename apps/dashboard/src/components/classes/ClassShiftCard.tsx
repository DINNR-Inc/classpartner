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
          "group relative w-full overflow-hidden rounded-xl shadow-lg",
          "transition-all duration-300 ease-in-out hover:shadow-2xl hover:-translate-y-2",
          "h-[200px]",
          "border border-border"
        )}
        style={{
          backgroundColor: `rgba(${accentRgb}, 0.05)`,
          borderLeft: `4px solid ${accentColor}`,
        }}
      >
        {/* Full Color Overlay on Hover */}
        <div
          className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{
            backgroundColor: `rgba(${accentRgb}, 0.2)`,
          }}
        />

        {/* Content Container */}
        <div className="relative flex h-full flex-col justify-between p-5 text-card-foreground">
          {/* Top Section: Icon and Code (aligned horizontally on hover) */}
          <div className="flex items-center gap-3">
            {/* Icon - shifts left on hover */}
            <div
              className="flex h-10 w-10 items-center justify-center rounded-full shrink-0 transition-all duration-500 ease-in-out group-hover:-translate-x-2"
              style={{
                backgroundColor: `rgba(${accentRgb}, 0.15)`,
                border: `2px solid rgba(${accentRgb}, 0.3)`,
              }}
            >
              <Icon className="h-5 w-5" style={{ color: accentColor }} />
            </div>

            {/* Class Code - slides in from right on hover */}
            <div className="overflow-hidden">
              <h3
                className="text-2xl font-bold opacity-0 translate-x-4 transition-all duration-500 ease-in-out group-hover:opacity-100 group-hover:translate-x-0"
                style={{ color: accentColor }}
              >
                {classItem.code}
              </h3>
            </div>
          </div>

          {/* Middle Section: Details (slides up on hover) */}
          <div className="space-y-2 transition-transform duration-500 ease-in-out group-hover:-translate-y-14">
            <div>
              <h3
                className="text-2xl font-bold group-hover:opacity-0 transition-opacity duration-300"
                style={{ color: accentColor }}
              >
                {classItem.code}
              </h3>
              <p className="text-xs text-muted-foreground line-clamp-1">{classItem.name}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {transcriptCount} {transcriptCount === 1 ? "session" : "sessions"}
                {lastActivity && ` • ${formatDistanceToNow(new Date(lastActivity), { addSuffix: true })}`}
              </p>
            </div>
          </div>

          {/* Bottom Section: Actions (revealed on hover) */}
          <div className="absolute -bottom-20 left-0 w-full p-5 opacity-0 transition-all duration-500 ease-in-out group-hover:bottom-0 group-hover:opacity-100">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 rounded-full hover:bg-accent border border-border"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onTogglePin(classItem.id);
                  }}
                  title={isPinned ? "Unpin" : "Pin"}
                >
                  <Pin
                    className="h-4 w-4"
                    style={{
                      color: isPinned ? accentColor : 'currentColor',
                      fill: isPinned ? accentColor : 'none'
                    }}
                  />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 rounded-full hover:bg-accent border border-border"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setArchiveDialogOpen(true);
                  }}
                  title="Archive"
                >
                  <Archive className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 rounded-full hover:bg-destructive/10 hover:text-destructive border border-border"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDeleteDialogOpen(true);
                  }}
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              <Button
                size="lg"
                className="shadow-lg"
                style={{
                  backgroundColor: accentColor,
                  color: 'white',
                }}
                onClick={handleOpenClass}
              >
                Open <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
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
