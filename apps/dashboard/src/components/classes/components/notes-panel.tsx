import * as React from "react";
import Link from "next/link";
import { ArrowRight, FileText, Pin, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Note } from "@/lib/types/class-dashboard";
import { EmptyState, formatRelative } from "./shared";

type NotesPanelProps = {
    classId: string;
    notes: Note[];
};

export function NotesPanel({ classId, notes }: NotesPanelProps) {
    const [search, setSearch] = React.useState("");
    const [newNoteDialogOpen, setNewNoteDialogOpen] = React.useState(false);
    const [newNoteTitle, setNewNoteTitle] = React.useState("");
    const [createdNotes, setCreatedNotes] = React.useState<Note[]>([]);

    // Merge created notes with existing notes
    const allNotes = React.useMemo(() => [...createdNotes, ...notes], [createdNotes, notes]);

    const pinned = allNotes.filter((note) => note.pinned);
    const others = allNotes.filter((note) => !note.pinned);

    const filteredPinned = pinned.filter((note) => note.title.toLowerCase().includes(search.toLowerCase()));
    const filteredOthers = others.filter((note) => note.title.toLowerCase().includes(search.toLowerCase()));

    const handleTogglePin = (noteId: string) => {
        setCreatedNotes((prev) =>
            prev.map((note) =>
                note.id === noteId ? { ...note, pinned: !note.pinned } : note
            )
        );
    };

    const handleCreateNote = () => {
        if (!newNoteTitle.trim()) return;

        // Create a new note object
        const newNote: Note = {
            id: `note-${Date.now()}`, // Temporary ID
            classId: classId,
            title: newNoteTitle.trim(),
            createdAt: new Date().toISOString(),
            pinned: false,
        };

        // Add to created notes
        setCreatedNotes((prev) => [newNote, ...prev]);
        setNewNoteTitle("");
        setNewNoteDialogOpen(false);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex items-center gap-2">
                    <Button onClick={() => setNewNoteDialogOpen(true)} className="gap-2 rounded-full">
                        <FileText className="h-4 w-4" />
                        New note
                    </Button>
                    <Button variant="ghost" className="gap-2" onClick={() => alert("Import notes (stub)")}>
                        <Upload className="h-4 w-4" />
                        Import
                    </Button>
                </div>
                <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search notes..."
                    className="h-9 w-full md:w-72 rounded-xl"
                />
            </div>

            <div className="space-y-8">
                <NoteSection title="Pinned" notes={filteredPinned} emptyMessage="No pinned notes yet" onTogglePin={handleTogglePin} />
                <NoteSection title="All notes" notes={filteredOthers} emptyMessage="No notes yet — create one" onTogglePin={handleTogglePin} />
            </div>

            {/* New Note Dialog */}
            <Dialog open={newNoteDialogOpen} onOpenChange={setNewNoteDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="text-2xl font-light" style={{ fontFamily: '"Work Sans", sans-serif' }}>Create new note</DialogTitle>
                        <DialogDescription className="text-sm">
                            Add a new note to this class. You can edit and add content after creation.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid gap-2">
                            <Label htmlFor="note-title">Note title</Label>
                            <Input
                                id="note-title"
                                value={newNoteTitle}
                                onChange={(e) => setNewNoteTitle(e.target.value)}
                                placeholder="Enter note title..."
                                className="rounded-xl"
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && newNoteTitle.trim()) {
                                        handleCreateNote();
                                    }
                                }}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setNewNoteDialogOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            onClick={handleCreateNote}
                            disabled={!newNoteTitle.trim()}
                        >
                            Create note
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

function NoteSection({ title, notes, emptyMessage, onTogglePin }: { title: string; notes: Note[]; emptyMessage: string; onTogglePin: (noteId: string) => void }) {
    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-light" style={{ fontFamily: '"Work Sans", sans-serif' }}>{title}</h3>
                <span className="text-sm text-muted-foreground">{notes.length} {notes.length === 1 ? "note" : "notes"}</span>
            </div>
            {notes.length === 0 ? (
                <EmptyState message={emptyMessage} />
            ) : (
                <div className="overflow-hidden rounded-xl border-2 border-border bg-card shadow-[0_2px_8px_rgba(0,0,0,0.04),0_1px_2px_rgba(0,0,0,0.06),inset_0_1px_0_rgba(255,255,255,0.1)]">
                    <div className="divide-y divide-border/50">
                        {notes.map((note) => (
                            <div key={note.id} className="flex items-center justify-between px-6 py-4 hover:bg-muted/30 transition-colors group">
                                <Link
                                    href={`/notes/${note.id}?classId=${note.classId}`}
                                    className="flex-1 min-w-0 flex items-center gap-4"
                                >
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate">
                                            {note.title}
                                        </p>
                                        <p className="text-xs text-muted-foreground mt-0.5">
                                            {formatRelative(note.createdAt)}
                                        </p>
                                    </div>
                                </Link>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8"
                                        onClick={(e) => {
                                            e.preventDefault();
                                            onTogglePin(note.id);
                                        }}
                                    >
                                        <Pin className={`h-4 w-4 transition-colors ${note.pinned ? 'fill-current text-primary' : 'text-muted-foreground'}`} />
                                    </Button>
                                    <Link href={`/notes/${note.id}?classId=${note.classId}`}>
                                        <Button variant="ghost" size="icon" className="h-8 w-8">
                                            <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                                        </Button>
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
