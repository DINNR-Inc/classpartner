"use client";

import * as React from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, BookOpen, GraduationCap, Beaker, Calculator, Globe, Palette, Music, Code, MoreVertical, Archive, Trash2, Plus } from "lucide-react";
import ClassDashboardPage from "@/components/classes/ClassDashboardPage";
import { ClassShiftCard } from "@/components/classes/ClassShiftCard";
import { getIconByName } from "@/components/classes/AppearanceEditor";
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
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

// Helper function to create URL-friendly slugs
function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

// Utility function to get icon for a class based on its code, name, or stored icon
function getClassIcon(classCode: string, className: string, storedIcon?: string) {
  // If there's a stored icon, use it
  if (storedIcon) {
    return getIconByName(storedIcon);
  }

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

// Utility function to get a color based on class ID or return stored colour
function getAccentColor(classId: string, storedColour?: string, storedColourRgb?: string): { color: string; rgb: string } {
  // If the class has a stored colour, use it
  if (storedColour && storedColourRgb) {
    return { color: storedColour, rgb: storedColourRgb };
  }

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

export default function ClassWorkspaceClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const classIdOrSlug = searchParams?.get("classId");
  const { classes: activeClasses, archivedClasses, ready, archiveClass, togglePin, pinnedIds, deleteClass, updateClass, addClass } = useClasses();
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
      icon: classRecord?.icon ?? seededDetail?.classInfo.icon ?? "book",
      colour: classRecord?.colour ?? seededDetail?.classInfo.colour ?? "#2563eb",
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
        onUpdateAppearance={async (id, colour, colourRgb, icon) => {
          await updateClass(id, { colour, colourRgb, icon });
        }}
        onAddClass={async (classData) => {
          await addClass(classData as ClassItem);
        }}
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
  onUpdateAppearance: (id: string, colour: string, colourRgb: string, icon: string) => Promise<void>;
  onAddClass: (classData: Partial<ClassItem>) => Promise<void>;
  restoreBusyId: string | null;
  restoreError: string | null;
};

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
  onUpdateAppearance,
  onAddClass,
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

  // Add class dialog state
  const [addOpen, setAddOpen] = React.useState(false);
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");

  const handleAdd = React.useCallback(() => {
    const c = code.trim();
    const n = name.trim();
    if (!c || !n) return;

    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : String(Date.now());

    // Generate default color based on class ID for consistency
    const colors = [
      { color: '#3B82F6', rgb: '59, 130, 246' },   // blue
      { color: '#10B981', rgb: '16, 185, 129' },   // green
      { color: '#F59E0B', rgb: '245, 158, 11' },   // amber
      { color: '#EF4444', rgb: '239, 68, 68' },    // red
      { color: '#8B5CF6', rgb: '139, 92, 246' },   // violet
      { color: '#EC4899', rgb: '236, 72, 153' },   // pink
      { color: '#06B6D4', rgb: '6, 182, 212' },    // cyan
    ];
    let hash = 0;
    for (let i = 0; i < id.length; i++) {
      hash = id.charCodeAt(i) + ((hash << 5) - hash);
    }
    const defaultColor = colors[Math.abs(hash) % colors.length] ?? colors[0];

    // Determine default icon based on class code/name
    let defaultIcon = "GraduationCap";
    const classCode = c.toLowerCase();
    const className = n.toLowerCase();

    if (classCode.includes('sci') || className.includes('science') || classCode.includes('bio') || classCode.includes('chem') || classCode.includes('phys')) {
      defaultIcon = "Beaker";
    } else if (classCode.includes('math') || classCode.includes('calc') || classCode.includes('alg') || className.includes('math')) {
      defaultIcon = "Calculator";
    } else if (classCode.includes('geo') || classCode.includes('hist') || className.includes('geography') || className.includes('history')) {
      defaultIcon = "Globe";
    } else if (classCode.includes('art') || className.includes('art') || className.includes('design')) {
      defaultIcon = "Palette";
    } else if (classCode.includes('music') || className.includes('music')) {
      defaultIcon = "Music";
    } else if (classCode.includes('cs') || classCode.includes('comp') || className.includes('computer') || className.includes('programming')) {
      defaultIcon = "Code";
    } else if (className.includes('literature') || className.includes('english') || className.includes('language')) {
      defaultIcon = "BookOpen";
    }

    onAddClass({
      id,
      code: c,
      name: n,
      slug: slugify(`${c}-${n}`),
      colour: defaultColor.color,
      colourRgb: defaultColor.rgb,
      icon: defaultIcon,
    });

    setCode("");
    setName("");
    setAddOpen(false);
  }, [code, name, onAddClass]);

  return (
    <div className="flex flex-1 flex-col gap-10 overflow-y-auto px-1 py-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-2">
          <h1 className="text-2xl font-normal tracking-tight md:text-3xl" style={{ fontFamily: '"Work Sans", sans-serif' }}>
            Classes workspace
          </h1>
          <p className="text-sm text-muted-foreground">
            Select a class to dive into its dashboard, or restore one you previously archived.
          </p>
        </div>

        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button
              size="sm"
              className="h-9 rounded-xl gap-2"
            >
              <Plus className="h-4 w-4" />
              <span>Add Class</span>
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add a class</DialogTitle>
            </DialogHeader>
            <div className="grid gap-3 py-2">
              <div className="grid gap-1">
                <Label htmlFor="code">Module code</Label>
                <Input
                  id="code"
                  placeholder="e.g., CS3240"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
              <div className="grid gap-1">
                <Label htmlFor="name">Class name</Label>
                <Input
                  id="name"
                  placeholder="e.g., Database Systems"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="ghost">Cancel</Button>
              </DialogClose>
              <Button onClick={handleAdd} disabled={!code.trim() || !name.trim()}>
                Add
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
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
              const { color: accentColor, rgb: accentRgb } = getAccentColor(cls.id, cls.colour, cls.colourRgb);
              const Icon = getClassIcon(cls.code, cls.name, cls.icon);
              const isPinned = pinnedIds.includes(cls.id);

              return (
                <ClassShiftCard
                  key={cls.id}
                  classItem={cls}
                  transcriptCount={transcriptCount}
                  lastActivity={lastActivity}
                  accentColor={accentColor}
                  accentRgb={accentRgb}
                  Icon={Icon}
                  isPinned={isPinned}
                  onTogglePin={onTogglePin}
                  onArchive={onArchive}
                  onDelete={onDelete}
                  onUpdateAppearance={onUpdateAppearance}
                />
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
              const { color: accentColor, rgb: accentRgb } = getAccentColor(cls.id, cls.colour, cls.colourRgb);
              const Icon = getClassIcon(cls.code, cls.name, cls.icon);
              const isPinned = pinnedIds.includes(cls.id);

              return (
                <ClassShiftCard
                  key={cls.id}
                  classItem={cls}
                  transcriptCount={transcriptCount}
                  lastActivity={lastActivity}
                  accentColor={accentColor}
                  accentRgb={accentRgb}
                  Icon={Icon}
                  isPinned={isPinned}
                  onTogglePin={onTogglePin}
                  onArchive={onArchive}
                  onDelete={onDelete}
                  onUpdateAppearance={onUpdateAppearance}
                />
              );
            })}
          </div>
        ) : (
          <Card className="border-dashed border-border/80">
            <CardHeader>
              <CardTitle className="text-base">No active classes yet</CardTitle>
              <CardDescription>
                Click the &ldquo;Add Class&rdquo; button above to create your first class and start organizing your transcripts.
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
                  const { color: accentColor } = getAccentColor(cls.id);
                  const Icon = getClassIcon(cls.code, cls.name, cls.icon);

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
