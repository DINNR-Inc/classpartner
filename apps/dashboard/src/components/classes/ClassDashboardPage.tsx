"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, FileText, Loader2, Mic, MoreVertical, Settings2 } from "lucide-react";

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import Aurora from "../Aurora";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useClasses } from "@/lib/classes/provider";
import { useDashboardData, type TranscriptionRecord } from "@/lib/dashboard/provider";

import type { ClassDashboardDetail } from "@/lib/types/class-dashboard";


import { ContextPanel } from "./components/context-panel";
import { NotesPanel } from "./components/notes-panel";
import { ClassOverviewPanel } from "./components/overview-panel";
import { SessionsPanel } from "./components/sessions-panel";
import { SettingsPanel } from "./components/settings-panel";
import { ClassAvatar } from "./components/shared";

interface ClassDashboardPageProps {
  detail: ClassDashboardDetail;
}

const DEFAULT_TAB = "overview";

export default function ClassDashboardPage({ detail }: ClassDashboardPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const { archiveClass, deleteClass, updateClass } = useClasses();
  const { transcriptions, addTranscription, updateTranscription, deleteTranscription } = useDashboardData();


  const [activeTab, setActiveTab] = React.useState(searchParams.get("tab") ?? DEFAULT_TAB);
  React.useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab) setActiveTab(tab);
  }, [searchParams]);

  // Set this class as active for overlay context
  React.useEffect(() => {
    if (typeof window !== "undefined" && window.transcriptStorage?.setActiveClass) {
      window.transcriptStorage.setActiveClass(detail.classInfo.id).catch((err: Error) => {
        console.error("Failed to set active class:", err);
      });
    }
  }, [detail.classInfo.id]);

  const handleTabChange = (val: string) => {
    setActiveTab(val);
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", val);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  // New Transcription State
  const [newTranscriptionDialogOpen, setNewTranscriptionDialogOpen] = React.useState(false);
  const [transcriptionName, setTranscriptionName] = React.useState("");
  const [isCreating, setIsCreating] = React.useState(false);

  // Archive/Delete State
  const [archiveDialogOpen, setArchiveDialogOpen] = React.useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [archiveBusy, setArchiveBusy] = React.useState(false);
  const [deleteClassBusy, setDeleteClassBusy] = React.useState(false);

  const handleNewTranscription = () => {
    setTranscriptionName("");
    setNewTranscriptionDialogOpen(true);
  };

  const createTranscription = async () => {
    if (!transcriptionName.trim()) return;
    setIsCreating(true);
    try {
      // Simulate processing delay
      await new Promise((resolve) => setTimeout(resolve, 1000));

      addTranscription({
        classId: detail.classInfo.id,
        title: transcriptionName.trim(),
        createdAt: new Date().toISOString(),
        status: "in-progress",
        durationMinutes: 0,
        summary: "New transcription created...",
        wordCount: 0,
      });

      setNewTranscriptionDialogOpen(false);
      setTranscriptionName("");
      // Switch to sessions tab
      handleTabChange("sessions");
    } catch (error) {
      console.error("Creation failed", error);
      alert("Failed to create transcription");
    } finally {
      setIsCreating(false);
    }
  };

  // Session Handlers
  const handleRenameSession = React.useCallback((record: TranscriptionRecord) => {
    const newTitle = prompt("Enter new title:", record.title);
    if (newTitle && newTitle.trim()) {
      updateTranscription(record.id, { title: newTitle.trim() });
    }
  }, [updateTranscription]);

  const handleDuplicateSession = React.useCallback((id: string) => {
    const record = transcriptions.find((t) => t.id === id);
    if (record) {
      addTranscription({
        ...record,
        id: undefined, // generate new
        title: `${record.title} (Copy)`,
        createdAt: new Date().toISOString(),
      });
    }
  }, [transcriptions, addTranscription]);

  const handleDeleteSession = React.useCallback((record: TranscriptionRecord) => {
    if (confirm(`Are you sure you want to delete "${record.title}"?`)) {
      deleteTranscription(record.id);
    }
  }, [deleteTranscription]);

  // Settings Handlers
  const openArchiveDialog = () => setArchiveDialogOpen(true);
  const openDeleteDialog = () => setDeleteDialogOpen(true);

  const handleArchiveClass = async () => {
    setArchiveBusy(true);
    try {
      await archiveClass(detail.classInfo.id, true);
      setArchiveDialogOpen(false);
      router.push("/classes/workspace");
    } catch (e) {
      console.error(e);
      alert("Failed to archive class");
    } finally {
      setArchiveBusy(false);
    }
  };

  const handleDeleteClass = async () => {
    setDeleteClassBusy(true);
    try {
      await deleteClass(detail.classInfo.id);
      setDeleteDialogOpen(false);
      router.push("/classes/workspace");
    } catch (e) {
      console.error(e);
      alert("Failed to delete class");
    } finally {
      setDeleteClassBusy(false);
    }
  };

  const handleSaveInstructions = async (text: string) => {
    await updateClass(detail.classInfo.id, {
      metadata: {
        ...detail.classInfo.metadata,
        customInstructions: text,
      }
    });
  };

  const handleSaveSettings = async (settings: { name: string; code: string; defaultLanguage: string; diarisation: boolean; autoNaming: string }) => {
    await updateClass(detail.classInfo.id, {
      name: settings.name,
      code: settings.code,
      metadata: {
        ...detail.classInfo.metadata,
        defaultLanguage: settings.defaultLanguage,
        diarisation: settings.diarisation,
        autoNamingPattern: settings.autoNaming,
      }
    });
  };

  // Calculate stats
  // We use stats from props, or could recalculate from logs.
  // For now use props.

  const allNotesCount = detail.notes.length;
  const pinnedNotes = detail.notes.filter((n) => n.pinned);

  // Filter transcriptions for this class
  const classTranscriptions = React.useMemo(() =>
    transcriptions.filter(t => t.classId === detail.classInfo.id),
    [transcriptions, detail.classInfo.id]);



  const classCode = detail.classInfo.code || "CL";

  return (
    <div className="flex h-full flex-col relative overflow-hidden transition-colors duration-500 -mx-4 -mb-4 -mt-3">
      {/* Aurora Background - extends to cover full viewport including sidebar margin changes */}
      <div className="fixed inset-0 z-0 pointer-events-none opacity-20 dark:opacity-60 brightness-250 dark:brightness-100">
        <Aurora
          colorStops={[detail.classInfo.colour, detail.classInfo.colour, detail.classInfo.colour]}
          speed={0}
        />
      </div>

      {/* Diffusion Overlay */}
      <div className="fixed inset-0 z-0 backdrop-blur-3xl pointer-events-none" />

      <div className="relative z-1 flex flex-col h-full">
        {/* Header */}
        <div className="sticky top-0 z-10">
          <div className="flex h-auto py-4 items-center justify-between px-6 mb-2">
            <div className="flex items-center gap-4">
              <ClassAvatar colour={detail.classInfo.colour} code={classCode} icon={detail.classInfo.icon} />
              <div>
                <h1 className="text-3xl font-light tracking-tight text-foreground" style={{ fontFamily: '"Work Sans", sans-serif' }}>
                  {detail.classInfo.name}
                </h1>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs text-muted-foreground font-medium px-0.5">{classCode}</span>

                  {detail.classInfo.pinned && (
                    <Badge variant="secondary" className="h-5 px-1.5 text-[10px] gap-0.5 ml-1">
                      <ArrowRight className="h-2.5 w-2.5 rotate-45" />
                      Pinned
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                className="gap-2 rounded-full shadow-sm hover:opacity-90 transition-opacity"
                style={{ backgroundColor: detail.classInfo.colour, color: '#ffffff' }}
                onClick={handleNewTranscription}
              >
                <Mic className="h-4 w-4" />
                New Transcription
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => handleTabChange("settings")}>
                    <Settings2 className="mr-2 h-4 w-4" />
                    Class settings
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={openArchiveDialog}>
                    Archive class
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="px-6">
            <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
              <TabsList className="inline-flex h-9 items-center justify-center rounded-full bg-muted/60 p-1 text-muted-foreground">
                <TabsTrigger value="overview" className="rounded-full px-4">
                  Overview
                </TabsTrigger>
                <TabsTrigger value="sessions" className="rounded-full px-4">
                  Sessions
                </TabsTrigger>
                <TabsTrigger value="notes" className="rounded-full px-4">
                  Notes
                </TabsTrigger>

                <TabsTrigger value="context" className="rounded-full px-4">
                  Context
                </TabsTrigger>
                <TabsTrigger value="settings" className="rounded-full px-4">
                  Settings
                </TabsTrigger>
              </TabsList>

              <div className="py-6">
                <TabsContent value="overview" className="m-0 focus-visible:outline-none">
                  <ClassOverviewPanel
                    stats={detail.stats}
                    recentSessions={detail.sessions.slice(0, 5)}
                    pinnedNotes={pinnedNotes}
                    allNotesCount={allNotesCount}
                    classInfo={detail.classInfo}
                  />
                </TabsContent>

                <TabsContent value="sessions" className="m-0 focus-visible:outline-none">
                  <SessionsPanel
                    sessions={detail.sessions}
                    transcriptions={classTranscriptions}
                    onRenameRequest={handleRenameSession}
                    onDuplicate={handleDuplicateSession}
                    onDeleteRequest={handleDeleteSession}
                  />
                </TabsContent>

                <TabsContent value="notes" className="m-0 focus-visible:outline-none">
                  <NotesPanel classId={detail.classInfo.id} notes={detail.notes} />
                </TabsContent>



                <TabsContent value="context" className="m-0 focus-visible:outline-none">
                  <ContextPanel
                    classId={detail.classInfo.id}
                    canEdit={detail.permissions.canEdit}
                    initialInstructions={detail.classInfo.metadata?.customInstructions}
                    onSaveInstructions={handleSaveInstructions}
                  />
                </TabsContent>

                <TabsContent value="settings" className="m-0 focus-visible:outline-none">
                  <SettingsPanel
                    detail={detail}
                    onArchiveClass={openArchiveDialog}
                    onDeleteClass={openDeleteDialog}
                    onSaveSettings={handleSaveSettings}
                    archiveBusy={archiveBusy}
                    deleteBusy={deleteClassBusy}
                  />
                </TabsContent>
              </div>
            </Tabs>
          </div>
        </div>

        {/* New Transcription Dialog */}
        <Dialog open={newTranscriptionDialogOpen} onOpenChange={setNewTranscriptionDialogOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Create New Transcription</DialogTitle>
              <DialogDescription>
                Enter a name for your new transcription session.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="transcription-name">Transcription Name</Label>
                <Input
                  id="transcription-name"
                  placeholder="e.g., Lecture 5 - Introduction to React"
                  value={transcriptionName}
                  onChange={(e) => setTranscriptionName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && transcriptionName.trim()) {
                      createTranscription();
                    }
                  }}
                  autoFocus
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setNewTranscriptionDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={createTranscription}
                disabled={isCreating || !transcriptionName.trim()}
                style={{ backgroundColor: detail.classInfo.colour, color: '#ffffff' }}
                className="hover:opacity-90 transition-opacity"
              >
                {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Create Transcription
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Archive / Delete Alerts */}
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
              <AlertDialogAction onClick={handleArchiveClass}>Archive</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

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
              <AlertDialogAction onClick={handleDeleteClass} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
