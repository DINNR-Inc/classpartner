"use client";

import Link from "next/link";
import { Pin, Archive, Trash2, type LucideIcon } from "lucide-react";
import { ShiftCard } from "@/components/ui/shift-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import type { ClassItem } from "@/lib/classes/provider";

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
  return (
    <Link
      href={`/classes/workspace?classId=${classItem.id}`}
      className="block relative"
    >
      {/* Background image layer */}
      <div
        className="absolute inset-0 rounded-xl overflow-hidden"
        style={{ zIndex: -1 }}
      >
        <div
          className="absolute inset-0 opacity-60"
          style={{
            background: `
              radial-gradient(circle at 20% 30%, rgba(${accentRgb}, 0.4) 0%, transparent 50%),
              radial-gradient(circle at 80% 70%, rgba(${accentRgb}, 0.3) 0%, transparent 50%),
              radial-gradient(circle at 50% 50%, rgba(${accentRgb}, 0.2) 0%, transparent 70%),
              linear-gradient(135deg,
                hsl(var(--background)) 0%,
                color-mix(in srgb, ${accentColor} 15%, hsl(var(--background))) 100%
              )
            `,
          }}
        />
        {/* Noise texture overlay for more depth */}
        <div
          className="absolute inset-0 opacity-[0.03] mix-blend-overlay"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 400 400' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' /%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' /%3E%3C/svg%3E")`,
            backgroundSize: '200px 200px',
          }}
        />
      </div>

      <ShiftCard
        className="w-full h-[110px] relative"
        style={{
          borderLeft: `4px solid ${accentColor}`,
        }}
        topContent={
          <div className="flex items-center gap-2">
            <div
              className="rounded-md p-1.5 flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: `rgba(${accentRgb}, 0.15)` }}
            >
              <Icon className="h-3.5 w-3.5" style={{ color: accentColor }} />
            </div>
            <h3 className="text-sm font-semibold truncate" style={{ color: accentColor }}>
              {classItem.code}
            </h3>
          </div>
        }
        topAnimateContent={
          <Badge
            variant="secondary"
            className="rounded-full text-[10px] font-medium px-2 py-0.5 mt-1.5"
            style={{
              backgroundColor: `rgba(${accentRgb}, 0.12)`,
              color: accentColor,
              borderColor: `rgba(${accentRgb}, 0.25)`,
            }}
          >
            {transcriptCount} session{transcriptCount === 1 ? "" : "s"}
          </Badge>
        }
        middleContent={
          <div className="w-full">
            <p className="text-base font-medium text-foreground line-clamp-2 leading-tight">
              {classItem.name}
            </p>
            {lastActivity && (
              <p className="text-[10px] text-muted-foreground mt-1">
                {formatDistanceToNow(new Date(lastActivity), { addSuffix: true })}
              </p>
            )}
          </div>
        }
        bottomContent={
          <div
            className="w-full flex items-center justify-end gap-0.9 pb-5"
            onClick={(e) => e.preventDefault()}
          >
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 hover:bg-accent/50"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onTogglePin(classItem.id);
              }}
              title={isPinned ? "Unpin class" : "Pin class"}
            >
              <Pin
                className="h-3.5 w-3.5"
                style={{
                  color: isPinned ? accentColor : 'currentColor',
                  fill: isPinned ? accentColor : 'none'
                }}
              />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 hover:bg-accent/50"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                void onArchive(classItem.id, true);
              }}
              title="Archive class"
            >
              <Archive className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 hover:bg-destructive/10 hover:text-destructive"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                void onDelete(classItem.id);
              }}
              title="Delete class"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        }
      />
    </Link>
  );
}
