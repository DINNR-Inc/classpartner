"use client";

import Link from "next/link";
import * as React from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, BookOpen, GraduationCap, Beaker, Calculator, Globe, Palette, Music, Code, MoreVertical, Pin, Archive, Trash2 } from "lucide-react";
import ClassDashboardPage from "@/components/classes/ClassDashboardPage";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ClassItem } from "@/lib/classes/provider";
import { useClasses } from "@/lib/classes/provider";
import { useDashboardData } from "@/lib/dashboard/provider";
import { getClassDashboardDetail, SEED_CLASS_IDS } from "@/lib/seed/data";
import type {
  ClassDashboardDetail,
  ClassStats,
  Note,
  Session,
  Permissions,
} from "@/lib/types/class-dashboard";
import { startOfWeek, format, formatDistanceToNow } from "date-fns";

/**
 * Choose an appropriate icon component for a class based on its code or name.
 *
 * @param classCode - The class code or short identifier (e.g., "BIO101") used to infer subject.
 * @param className - The full class name used to infer subject when code is not indicative.
 * @returns The icon component corresponding to the inferred subject (e.g., Beaker, Calculator); returns `GraduationCap` if no specific match is found.
 */
function getClassIcon(classCode: string, className: string) {
  const code = classCode.toLowerCase();
  const name = className.toLowerCase();

  if (code.includes('sci') || name.includes('science') || code.includes('bio') || code.includes('chem') || code.includes('phys')) {
    return Beaker;
  }
  if (code.includes('math') || code.includes('calc') || code.includes('alg') || name.includes('math')) {
    return Calculator;
  }
  if (code.includes('geo') || code.includes('hist') || name.includes('geography') || name.includes('history')) {
    return Globe;
  }
  if (code.includes('art') || name.includes('art') || name.includes('design')) {
    return Palette;
  }
  if (code.includes('music') || name.includes('music')) {
    return Music;
  }
  if (code.includes('cs') || code.includes('comp') || name.includes('computer') || name.includes('programming')) {
    return Code;
  }
  if (name.includes('literature') || name.includes('english') || name.includes('language')) {
    return BookOpen;
  }

  return GraduationCap; // Default icon
}

/**
 * Selects a deterministic accent color for a class based on its identifier.
 *
 * @param classId - A stable identifier for the class used to choose the color
 * @returns An object containing `color` (hex string) and `rgb` (comma-separated RGB components)
 */
function getAccentColor(classId: string): { color: string; rgb: string } {
  const colors = [
    { color: '#3b82f6', rgb: '59, 130, 246' },   // blue
    { color: '#10b981', rgb: '16, 185, 129' },   // green
    { color: '#f59e0b', rgb: '245, 158, 11' },   // amber
    { color: '#ef4444', rgb: '239, 68, 68' },    // red
    { color: '#8b5cf6', rgb: '139, 92, 246' },   // violet
    { color: '#ec4899', rgb: '236, 72, 153' },   // pink
    { color: '#06b6d4', rgb: '6, 182, 212' },    // cyan
  ];

  // Simple hash function to consistently get the same color for the same ID
  let hash = 0;
  for (let i = 0; i < classId.length; i++) {
    hash = classId.charCodeAt(i) + ((hash << 5) - hash);
  }

  return colors[Math.abs(hash) % colors.length] ?? colors[0];
}

/**
 * Render the class workspace UI and switch between the landing view, archived-class notice, or a class dashboard based on query params and loaded data.
 *
 * The component derives class-level counts and activity from transcriptions, resolves active or archived class records by id/slug, and wires handlers for restore, pin, archive, and delete actions into the rendered views.
 *
 * @returns The React element representing the class workspace (landing, archived notice, or detailed class dashboard) for the current route and data state.
 */
export default function ClassWorkspaceClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const classIdOrSlug = searchParams?.get("classId");
  const { classes: activeClasses, archivedClasses, ready, archiveClass, togglePin, pinnedIds, deleteClass } = useClasses();
  const { transcriptions } = useDashboardData();

  const transcriptionCounts = React.useMemo(() => {
    return transcriptions.reduce<Record<string, number>>((acc, tx) => {
      if (!tx.classId) return acc;
      acc[tx.classId] = (acc[tx.classId] ?? 0) + 1;
      return acc;
    }, {});
  }, [transcriptions]);

  const lastActivityDates = React.useMemo(() => {
    return transcriptions.reduce<Record<string, string>>((acc, tx) => {
      if (!tx.classId || !tx.createdAt) return acc;
      if (!acc[tx.classId] || new Date(tx.createdAt) > new Date(acc[tx.classId])) {
        acc[tx.classId] = tx.createdAt;
      }
      return acc;
    }, {});
  }, [transcriptions]);

  const [restoreBusyId, setRestoreBusyId] = React.useState<string | null>(null);
  const [restoreError, setRestoreError] = React.useState<string | null>(null);

  const classRecord = React.useMemo(() => {
    if (!classIdOrSlug) return undefined;
    return (
      activeClasses.find((cls) => cls.id === classIdOrSlug) ??
      activeClasses.find((cls) => cls.slug === classIdOrSlug)
    );
  }, [activeClasses, classIdOrSlug]);

  const archivedRecord = React.useMemo(() => {
    if (!classIdOrSlug) return undefined;
    return (
      archivedClasses.find((cls) => cls.id === classIdOrSlug) ??
      archivedClasses.find((cls) => cls.slug === classIdOrSlug)
    );
  }, [archivedClasses, classIdOrSlug]);

  const handleRestore = React.useCallback(
    async (id: string, opts: { select?: boolean } = {}) => {
      setRestoreError(null);
      setRestoreBusyId(id);
      const result = await archiveClass(id, false);
      setRestoreBusyId(null);
      if (!result.success) {
        setRestoreError(result.error ?? "Failed to restore class");
        return false;
      }
      if (opts.select) {
        router.replace(`/classes/workspace?classId=${id}`);
        router.refresh();
      }
      return true;
    },
    [archiveClass, router]
  );

  const seededDetail = React.useMemo(
    () => (classIdOrSlug ? getClassDashboardDetail(classIdOrSlug) : undefined),
    [classIdOrSlug]
  );

  const derivedDetail = React.useMemo<ClassDashboardDetail | null>(() => {
    if (!classRecord && !seededDetail) {
      return null;
    }

    const id = classRecord?.id ?? seededDetail?.classInfo.id ?? classIdOrSlug ?? "unknown";
    const code = classRecord?.code ?? seededDetail?.classInfo.code ?? id.toUpperCase();
    const name =
      classRecord?.name ??
      seededDetail?.classInfo.name ??
      code
        .split("-")
        .map((token) => token.charAt(0).toUpperCase() + token.slice(1))
        .join(" ");

    const classInfo: ClassDashboardDetail["classInfo"] = {
      id,
      name,
      code,
      icon: seededDetail?.classInfo.icon ?? "book",
      colour: seededDetail?.classInfo.colour ?? "#2563eb",
      semester: seededDetail?.classInfo.semester ?? "Current semester",
      createdAt: seededDetail?.classInfo.createdAt ?? new Date().toISOString(),
      updatedAt: seededDetail?.classInfo.updatedAt ?? new Date().toISOString(),
      pinned: classRecord ? SEED_CLASS_IDS.includes(classRecord.id) : false,
      metadata: seededDetail?.classInfo.metadata ?? {},
    };

    const classTranscriptions = transcriptions.filter((tx) => tx.classId === id);
    const sessions: Session[] =
      seededDetail?.sessions ??
      classTranscriptions.map((tx) => ({
        id: tx.id,
        classId: id,
        title: tx.title,
        date: tx.createdAt,
        durationMinutes: tx.durationMinutes ?? 0,
        status: tx.status === "completed" ? "ready" : tx.status === "in-progress" ? "processing" : "failed",
        lastEditedAt: tx.createdAt,
        wordCount: tx.wordCount,
      }));

    const notes: Note[] = seededDetail?.notes ?? [];

    const stats: ClassStats =
      seededDetail?.stats ?? buildStatsFromTranscriptions(classTranscriptions);

    const permissions: Permissions =
      seededDetail?.permissions ?? { canEdit: true, canDelete: true, canShare: true };

    return {
      classInfo,
      stats,
      sessions,
      notes,
      permissions,
    };
  }, [classRecord, classIdOrSlug, seededDetail, transcriptions]);

  if (!ready) {
    return (
      <div className="flex flex-1 items-center justify-center p-4 pt-0 text-sm text-muted-foreground">
        Loading class workspace…
      </div>
    );
  }

  if (!classIdOrSlug) {
    return (
      <ClassWorkspaceLanding
        activeClasses={activeClasses}
        archivedClasses={archivedClasses}
        transcriptionCounts={transcriptionCounts}
        lastActivityDates={lastActivityDates}
        pinnedIds={pinnedIds}
        onRestore={handleRestore}
        onTogglePin={togglePin}
        onArchive={archiveClass}
        onDelete={deleteClass}
        restoreBusyId={restoreBusyId}
        restoreError={restoreError}
      />
    );
  }

  if (archivedRecord) {
    return (
      <ArchivedClassNotice
        classItem={archivedRecord}
        onRestore={() => handleRestore(archivedRecord.id, { select: true })}
        restoring={restoreBusyId === archivedRecord.id}
        error={restoreError}
      />
    );
  }

  if (!derivedDetail) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4 pt-0 text-sm text-muted-foreground">
        <p>That class is not available yet.</p>
        <button
          type="button"
          className="rounded-full border border-border px-4 py-2 text-xs"
          onClick={() => router.back()}
        >
          Go back
        </button>
      </div>
    );
  }

  return <ClassDashboardPage detail={derivedDetail} />;
}

type ClassWorkspaceLandingProps = {
  activeClasses: ClassItem[];
  archivedClasses: ClassItem[];
  transcriptionCounts: Record<string, number>;
  lastActivityDates: Record<string, string>;
  pinnedIds: string[];
  onRestore: (id: string, opts?: { select?: boolean }) => Promise<boolean>;
  onTogglePin: (id: string) => void;
  onArchive: (id: string, archive: boolean) => Promise<{ success: boolean; error?: string }>;
  onDelete: (id: string) => Promise<{ success: boolean; error?: string }>;
  restoreBusyId: string | null;
  restoreError: string | null;
};

/**
 * Render the classes workspace landing view that lists pinned, active, and archived classes and exposes actions for pinning, archiving, restoring, and deleting.
 *
 * @param activeClasses - Array of active class records shown in the workspace.
 * @param archivedClasses - Array of archived class records shown in the collapsed archived section.
 * @param transcriptionCounts - Map of classId to number of transcription sessions for that class.
 * @param lastActivityDates - Map of classId to the ISO timestamp of the last transcription activity for that class.
 * @param pinnedIds - Array of class IDs that are pinned and shown in the "Pinned classes" section.
 * @param onRestore - Restore an archived class by id; may be called without selecting the restored class.
 * @param onTogglePin - Toggle the pinned state for a class id.
 * @param onArchive - Archive or unarchive a class; resolves with success status and optional error.
 * @param onDelete - Permanently delete a class by id; resolves with success status and optional error.
 * @param restoreBusyId - Class id currently undergoing a restore operation, or `null` when idle.
 * @param restoreError - Optional error message produced by the most recent restore attempt.
 *
 * @returns A React element representing the landing UI for the classes workspace.
 */
function ClassWorkspaceLanding({
  activeClasses,
  archivedClasses,
  transcriptionCounts,
  lastActivityDates,
  pinnedIds,
  onRestore,
  onTogglePin,
  onArchive,
  onDelete,
  restoreBusyId,
  restoreError,
}: ClassWorkspaceLandingProps) {
  const pinnedClasses = React.useMemo(
    () => activeClasses.filter((cls) => pinnedIds.includes(cls.id)),
    [activeClasses, pinnedIds]
  );
  const unpinnedClasses = React.useMemo(
    () => activeClasses.filter((cls) => !pinnedIds.includes(cls.id)),
    [activeClasses, pinnedIds]
  );

  const hasPinned = pinnedClasses.length > 0;
  const hasUnpinned = unpinnedClasses.length > 0;
  const hasArchived = archivedClasses.length > 0;
  const [isArchivedExpanded, setIsArchivedExpanded] = React.useState(false);

  return (
    <div className="flex flex-1 flex-col gap-10 overflow-y-auto px-1 py-4">
      <div className="space-y-2">
        <h1 className="text-2xl font-normal tracking-tight md:text-3xl" style={{ fontFamily: '"Work Sans", sans-serif' }}>
          Classes workspace
        </h1>
        <p className="text-sm text-muted-foreground">
          Select a class to dive into its dashboard, or restore one you previously archived.
        </p>
      </div>

      {restoreError ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2 text-sm text-destructive animate-in fade-in slide-in-from-top-2 duration-300">
          {restoreError}
        </div>
      ) : null}

      {hasPinned && (
        <section className="space-y-6">
          <div>
            <h2 className="text-2xl font-light mb-1" style={{ fontFamily: '"Work Sans", sans-serif' }}>
              Pinned classes
            </h2>
            <p className="text-sm text-muted-foreground">
              Quick access to your most important classes.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {pinnedClasses.map((cls) => {
              const transcriptCount = transcriptionCounts[cls.id] ?? 0;
              const lastActivity = lastActivityDates[cls.id];
              const { color: accentColor, rgb: accentRgb } = getAccentColor(cls.id);
              const Icon = getClassIcon(cls.code, cls.name);
              const isPinned = pinnedIds.includes(cls.id);

              return (
                <div key={cls.id} className="group relative">
                  <Link
                    href={`/classes/workspace?classId=${cls.id}`}
                    className="block"
                  >
                    <Card
                      className="relative overflow-hidden rounded-2xl backdrop-blur-sm bg-background cursor-pointer h-full transition-all duration-300"
                      style={{
                        borderWidth: '1px',
                        borderColor: 'hsl(var(--border) / 0.6)',
                        borderLeftWidth: '4px',
                        borderLeftColor: accentColor,
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = accentColor;
                        e.currentTarget.style.borderLeftColor = accentColor;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = 'hsl(var(--border) / 0.6)';
                        e.currentTarget.style.borderLeftColor = accentColor;
                      }}
                    >
                      <CardHeader className="space-y-2.5 p-4">
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-start gap-2.5 flex-1 min-w-0">
                            <div
                              className="rounded-lg p-2 flex items-center justify-center flex-shrink-0"
                              style={{ backgroundColor: `color-mix(in srgb, ${accentColor} 15%, transparent)` }}
                            >
                              <Icon className="h-4 w-4" style={{ color: accentColor }} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <CardTitle className="text-base font-semibold leading-tight mb-0.5 truncate">
                                {cls.code}
                              </CardTitle>
                              <p className="text-xs text-muted-foreground line-clamp-2">
                                {cls.name}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge
                            variant="secondary"
                            className="rounded-full text-xs font-medium px-2 py-0.5"
                            style={{
                              backgroundColor: `color-mix(in srgb, ${accentColor} 10%, transparent)`,
                              color: accentColor,
                              borderColor: `color-mix(in srgb, ${accentColor} 30%, transparent)`,
                            }}
                          >
                            {transcriptCount} session{transcriptCount === 1 ? "" : "s"}
                          </Badge>
                          {lastActivity && (
                            <span className="text-xs text-muted-foreground">
                              • {formatDistanceToNow(new Date(lastActivity), { addSuffix: true })}
                            </span>
                          )}
                        </div>
                      </CardHeader>
                    </Card>
                  </Link>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute top-2 right-2 h-8 w-8 opacity-0 group-hover:opacity-100 hover:bg-accent transition-opacity z-10"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          void onTogglePin(cls.id);
                        }}
                      >
                        <Pin className="mr-2 h-4 w-4" />
                        {isPinned ? "Unpin" : "Pin"}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          void onArchive(cls.id, true);
                        }}
                      >
                        <Archive className="mr-2 h-4 w-4" />
                        Archive
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onDelete(cls.id);
                        }}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="space-y-6">
        <div>
          <h2 className="text-2xl font-light mb-1" style={{ fontFamily: '"Work Sans", sans-serif' }}>
            Active classes
          </h2>
          <p className="text-sm text-muted-foreground">
            These classes appear in your workspace and sidebar.
          </p>
        </div>

        {hasUnpinned ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {unpinnedClasses.map((cls) => {
              const transcriptCount = transcriptionCounts[cls.id] ?? 0;
              const lastActivity = lastActivityDates[cls.id];
              const { color: accentColor, rgb: accentRgb } = getAccentColor(cls.id);
              const Icon = getClassIcon(cls.code, cls.name);
              const isPinned = pinnedIds.includes(cls.id);

              return (
                <div key={cls.id} className="group relative">
                  <Link
                    href={`/classes/workspace?classId=${cls.id}`}
                    className="block"
                  >
                    <Card
                      className="relative overflow-hidden rounded-2xl backdrop-blur-sm bg-background cursor-pointer h-full transition-all duration-300"
                      style={{
                        borderWidth: '1px',
                        borderColor: 'hsl(var(--border) / 0.6)',
                        borderLeftWidth: '4px',
                        borderLeftColor: accentColor,
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = accentColor;
                        e.currentTarget.style.borderLeftColor = accentColor;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = 'hsl(var(--border) / 0.6)';
                        e.currentTarget.style.borderLeftColor = accentColor;
                      }}
                    >
                      <CardHeader className="space-y-2.5 p-4">
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-start gap-2.5 flex-1 min-w-0">
                            <div
                              className="rounded-lg p-2 flex items-center justify-center flex-shrink-0"
                              style={{ backgroundColor: `color-mix(in srgb, ${accentColor} 15%, transparent)` }}
                            >
                              <Icon className="h-4 w-4" style={{ color: accentColor }} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <CardTitle className="text-base font-semibold leading-tight mb-0.5 truncate">
                                {cls.code}
                              </CardTitle>
                              <p className="text-xs text-muted-foreground line-clamp-2">
                                {cls.name}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge
                            variant="secondary"
                            className="rounded-full text-xs font-medium px-2 py-0.5"
                            style={{
                              backgroundColor: `color-mix(in srgb, ${accentColor} 10%, transparent)`,
                              color: accentColor,
                              borderColor: `color-mix(in srgb, ${accentColor} 30%, transparent)`,
                            }}
                          >
                            {transcriptCount} session{transcriptCount === 1 ? "" : "s"}
                          </Badge>
                          {lastActivity && (
                            <span className="text-xs text-muted-foreground">
                              • {formatDistanceToNow(new Date(lastActivity), { addSuffix: true })}
                            </span>
                          )}
                        </div>
                      </CardHeader>
                    </Card>
                  </Link>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="absolute top-2 right-2 h-8 w-8 opacity-0 group-hover:opacity-100 hover:bg-accent transition-opacity z-10"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          void onTogglePin(cls.id);
                        }}
                      >
                        <Pin className="mr-2 h-4 w-4" />
                        {isPinned ? "Unpin" : "Pin"}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={(e) => {
                          e.stopPropagation();
                          void onArchive(cls.id, true);
                        }}
                      >
                        <Archive className="mr-2 h-4 w-4" />
                        Archive
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onDelete(cls.id);
                        }}
                      >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              );
            })}
          </div>
        ) : (
          <Card className="border-dashed border-border/80">
            <CardHeader>
              <CardTitle className="text-base">No active classes yet</CardTitle>
              <CardDescription>
                Add a class from the sidebar to start collecting transcripts and notes.
              </CardDescription>
            </CardHeader>
          </Card>
        )}
      </section>

      <section className="space-y-6 pb-6">
        <button
          type="button"
          onClick={() => setIsArchivedExpanded(!isArchivedExpanded)}
          className="w-full text-left group"
        >
          <div className="flex items-center gap-2">
            {isArchivedExpanded ? (
              <ChevronDown className="h-5 w-5 text-muted-foreground transition-transform" />
            ) : (
              <ChevronRight className="h-5 w-5 text-muted-foreground transition-transform" />
            )}
            <h2 className="text-2xl font-light mb-1" style={{ fontFamily: '"Work Sans", sans-serif' }}>
              Archived classes
            </h2>
          </div>
          <p className="text-sm text-muted-foreground ml-7">
            Archived classes are hidden from the workspace but keep their transcripts intact. Restore them
            whenever you need to pick things back up.
          </p>
        </button>

        {isArchivedExpanded && (
          <div className="ml-7">
            {hasArchived ? (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {archivedClasses.map((cls) => {
                  const transcriptCount = transcriptionCounts[cls.id] ?? 0;
                  const lastActivity = lastActivityDates[cls.id];
                  const restoring = restoreBusyId === cls.id;
                  const { color: accentColor, rgb: accentRgb } = getAccentColor(cls.id);
                  const Icon = getClassIcon(cls.code, cls.name);

                  return (
                    <div key={`arch-${cls.id}`} className="group relative">
                      <Card
                        className="relative overflow-hidden border-border/40 rounded-2xl backdrop-blur-sm bg-background transition-all duration-300 hover:border-border/60 opacity-75 hover:opacity-100"
                        style={{
                          borderLeftWidth: '4px',
                          borderLeftColor: `color-mix(in srgb, ${accentColor} 50%, gray)`,
                        }}
                      >
                        <CardHeader className="space-y-2.5 p-4 pb-3">
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-start gap-2.5 flex-1 min-w-0">
                              <div
                                className="rounded-lg p-2 flex items-center justify-center flex-shrink-0 opacity-60"
                                style={{ backgroundColor: `color-mix(in srgb, ${accentColor} 10%, transparent)` }}
                              >
                                <Icon className="h-4 w-4" style={{ color: `color-mix(in srgb, ${accentColor} 70%, gray)` }} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <CardTitle className="text-base font-semibold leading-tight mb-0.5 truncate text-muted-foreground">
                                  {cls.code}
                                </CardTitle>
                                <p className="text-xs text-muted-foreground/70 line-clamp-2">
                                  {cls.name}
                                </p>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge
                              variant="outline"
                              className="rounded-full text-xs font-medium opacity-70 px-2 py-0.5"
                            >
                              {transcriptCount} session{transcriptCount === 1 ? "" : "s"}
                            </Badge>
                            {lastActivity && (
                              <span className="text-xs text-muted-foreground/60">
                                • {formatDistanceToNow(new Date(lastActivity), { addSuffix: true })}
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-muted-foreground/60 italic">
                            Archived — restore to access
                          </p>
                        </CardHeader>

                        <CardFooter className="pt-0 px-4 pb-4">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={restoring}
                            onClick={() => {
                              void onRestore(cls.id);
                            }}
                            className="w-full rounded-lg font-medium transition-all hover:bg-accent"
                          >
                            {restoring ? "Restoring…" : "Restore class"}
                          </Button>
                        </CardFooter>
                      </Card>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="absolute top-2 right-2 h-8 w-8 opacity-0 group-hover:opacity-100 hover:bg-accent transition-opacity z-10"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                          >
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              void onRestore(cls.id);
                            }}
                            disabled={restoring}
                          >
                            <Archive className="mr-2 h-4 w-4" />
                            Restore
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              void onDelete(cls.id);
                            }}
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  );
                })}
              </div>
            ) : (
              <Card className="border-dashed border-border/80">
                <CardHeader>
                  <CardTitle className="text-base">No archived classes</CardTitle>
                  <CardDescription>
                    Archive a class from its dashboard settings when you want to hide it without deleting anything.
                  </CardDescription>
                </CardHeader>
              </Card>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

type ArchivedClassNoticeProps = {
  classItem: ClassItem;
  onRestore: () => Promise<boolean>;
  restoring: boolean;
  error: string | null;
};

function ArchivedClassNotice({ classItem, onRestore, restoring, error }: ArchivedClassNoticeProps) {
  const label =
    classItem.code && classItem.code.trim()
      ? `${classItem.code} — ${classItem.name}`
      : classItem.name;

  return (
    <div className="flex flex-1 items-center justify-center p-4 pt-0">
      <Card className="max-w-md border-border/70">
        <CardHeader className="space-y-2 text-center">
          <CardTitle>{label}</CardTitle>
          <CardDescription>This class is archived and hidden from your workspace.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm text-muted-foreground">
          <p>Restore it to continue adding new transcripts or reviewing past sessions.</p>
          {error ? <p className="text-destructive">{error}</p> : null}
        </CardContent>
        <CardFooter className="flex justify-center">
          <Button
            onClick={() => {
              void onRestore();
            }}
            disabled={restoring}
          >
            {restoring ? "Restoring…" : "Restore class"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

function buildStatsFromTranscriptions(transcriptions: { durationMinutes?: number; createdAt: string }[]): ClassStats {
  if (transcriptions.length === 0) {
    return {
      totalMinutes: 0,
      sessionCount: 0,
      avgSessionMinutes: 0,
      weeklyTimeSeries: [],
    };
  }

  const totalMinutes = transcriptions.reduce(
    (sum, tx) => sum + (tx.durationMinutes ?? 0),
    0
  );
  const sessionCount = transcriptions.length;
  const avgSessionMinutes = Math.round(totalMinutes / sessionCount);
  const lastSessionAt = transcriptions
    .map((tx) => tx.createdAt)
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];

  const byWeek = new Map<string, number>();
  transcriptions.forEach((tx) => {
    const week = startOfWeek(new Date(tx.createdAt), { weekStartsOn: 1 });
    const key = format(week, "yyyy-MM-dd");
    byWeek.set(key, (byWeek.get(key) ?? 0) + (tx.durationMinutes ?? 0));
  });

  const weeklyTimeSeries = Array.from(byWeek.entries())
    .sort((a, b) => new Date(a[0]).getTime() - new Date(b[0]).getTime())
    .map(([date, minutes]) => ({ date, minutes }));

  return {
    totalMinutes,
    sessionCount,
    avgSessionMinutes,
    lastSessionAt,
    weeklyTimeSeries,
  };
}