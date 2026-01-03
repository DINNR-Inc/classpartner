import * as React from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
    ArrowRight,
    ChevronDown,
    ChevronUp,
    ListFilter,
    MoreVertical
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import type { TranscriptionRecord } from "@/lib/dashboard/provider";
import type { Session } from "@/lib/types/class-dashboard";
import { formatDuration, StatusBadge } from "./shared";

type SessionsPanelProps = {
    sessions: Session[];
    transcriptions: TranscriptionRecord[];
    onRenameRequest: (record: TranscriptionRecord) => void;
    onDuplicate: (id: string) => void;
    onDeleteRequest: (record: TranscriptionRecord) => void;
};

export function SessionsPanel({
    sessions,
    transcriptions,
    onRenameRequest,
    onDuplicate,
    onDeleteRequest,
}: SessionsPanelProps) {
    const [search, setSearch] = React.useState("");
    const [status, setStatus] = React.useState<"all" | Session["status"]>("all");
    const [sortColumn, setSortColumn] = React.useState<"title" | "date" | "duration" | null>("date");
    const [sortDirection, setSortDirection] = React.useState<"asc" | "desc">("desc");
    const [selected, setSelected] = React.useState<Set<string>>(new Set());

    const handleColumnSort = (column: "title" | "date" | "duration") => {
        if (sortColumn === column) {
            if (sortDirection === "desc") {
                setSortDirection("asc");
            } else if (sortDirection === "asc") {
                setSortColumn(null);
                setSortDirection("desc");
            }
        } else {
            setSortColumn(column);
            setSortDirection("desc");
        }
    };

    const filtered = React.useMemo(() => {
        return sessions
            .filter((session) => {
                if (status !== "all" && session.status !== status) return false;
                if (!search) return true;
                return session.title.toLowerCase().includes(search.toLowerCase());
            })
            .sort((a, b) => {
                if (!sortColumn) return 0;
                switch (sortColumn) {
                    case "date": {
                        const dateCompare = new Date(a.date).getTime() - new Date(b.date).getTime();
                        return sortDirection === "asc" ? dateCompare : -dateCompare;
                    }
                    case "title": {
                        const titleCompare = a.title.localeCompare(b.title);
                        return sortDirection === "asc" ? titleCompare : -titleCompare;
                    }
                    case "duration": {
                        const durationCompare = a.durationMinutes - b.durationMinutes;
                        return sortDirection === "asc" ? durationCompare : -durationCompare;
                    }
                    default:
                        return 0;
                }
            });
    }, [search, sessions, sortColumn, sortDirection, status]);

    const toggleSelection = (id: string, checked: boolean) => {
        setSelected((prev) => {
            const next = new Set(prev);
            if (checked) {
                next.add(id);
            } else {
                next.delete(id);
            }
            return next;
        });
    };

    const selectAll = (checked: boolean) => {
        setSelected(checked ? new Set(filtered.map((session) => session.id)) : new Set());
    };

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                    <Input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search transcriptions..."
                        className="h-9 w-64 rounded-xl"
                    />
                    <Select value={status} onValueChange={(value) => setStatus(value as typeof status)}>
                        <SelectTrigger className="h-9 w-40 rounded-xl">
                            <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All statuses</SelectItem>
                            <SelectItem value="ready">Ready</SelectItem>
                            <SelectItem value="processing">Processing</SelectItem>
                            <SelectItem value="failed">Failed</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                <Button variant="ghost" size="sm" className="gap-2">
                    <ListFilter className="h-4 w-4" />
                    Advanced filters
                </Button>
            </div>

            {selected.size > 0 ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                    <span className="font-medium">{selected.size} selected</span>
                    <Button variant="secondary" size="sm" onClick={() => alert("Bulk delete (stub)")}>
                        Delete
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => alert("Move transcriptions (stub)")}>
                        Move to class
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => alert("Export transcriptions (stub)")}>
                        Export
                    </Button>
                </div>
            ) : null}

            <div className="overflow-hidden rounded-xl border border-border/50 bg-card/75 dark:bg-card/40 backdrop-blur-md shadow-sm">
                <table className="w-full min-w-[680px] text-sm">
                    <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
                        <tr>
                            <th className="px-4 py-3 text-left">
                                <Checkbox
                                    aria-label="Select all transcriptions"
                                    checked={selected.size > 0 && selected.size === filtered.length}
                                    onCheckedChange={(checked) => selectAll(Boolean(checked))}
                                />
                            </th>
                            <th className="px-4 py-3 text-left">
                                <button
                                    onClick={() => handleColumnSort("title")}
                                    className="flex items-center gap-1 hover:text-foreground transition-colors"
                                >
                                    Title
                                    {sortColumn === "title" && (
                                        sortDirection === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
                                    )}
                                </button>
                            </th>
                            <th className="px-4 py-3 text-left">
                                <button
                                    onClick={() => handleColumnSort("date")}
                                    className="flex items-center gap-1 hover:text-foreground transition-colors"
                                >
                                    Date
                                    {sortColumn === "date" && (
                                        sortDirection === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
                                    )}
                                </button>
                            </th>
                            <th className="px-4 py-3 text-left">
                                <button
                                    onClick={() => handleColumnSort("duration")}
                                    className="flex items-center gap-1 hover:text-foreground transition-colors"
                                >
                                    Duration
                                    {sortColumn === "duration" && (
                                        sortDirection === "asc" ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />
                                    )}
                                </button>
                            </th>
                            <th className="px-4 py-3 text-left">Status</th>
                            <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-4 py-6 text-center text-sm text-muted-foreground">
                                    No transcriptions match the current filters.
                                </td>
                            </tr>
                        ) : (
                            filtered.map((session) => {
                                const isChecked = selected.has(session.id);
                                const record = transcriptions.find((tx) => tx.id === session.id);
                                const hasRecord = Boolean(record);
                                return (
                                    <tr key={session.id} className="border-t border-border/60">
                                        <td className="px-4 py-3 align-middle">
                                            <Checkbox
                                                checked={isChecked}
                                                onCheckedChange={(checked) => toggleSelection(session.id, Boolean(checked))}
                                                aria-label={`Select ${session.title}`}
                                            />
                                        </td>
                                        <td className="px-4 py-3 align-middle font-medium">
                                            {hasRecord ? (
                                                <Link href={`/transcriptions/view?id=${session.id}`} className="hover:underline">
                                                    {session.title}
                                                </Link>
                                            ) : (
                                                <span>{session.title}</span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 align-middle text-muted-foreground">
                                            {format(new Date(session.date), "dd MMM yyyy, h:mma")}
                                        </td>
                                        <td className="px-4 py-3 align-middle text-muted-foreground">
                                            {formatDuration(session.durationMinutes)}
                                        </td>
                                        <td className="px-4 py-3 align-middle">
                                            <StatusBadge status={session.status} />
                                        </td>
                                        <td className="px-4 py-3 align-middle text-right">
                                            {hasRecord ? null : (
                                                <p className="pb-2 text-[10px] uppercase tracking-wide text-muted-foreground">
                                                    Seed transcription
                                                </p>
                                            )}
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" aria-label="Transcription actions">
                                                        <MoreVertical className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem asChild disabled={!hasRecord}>
                                                        <Link href={`/transcriptions/view?id=${session.id}`}>Open</Link>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        disabled={!hasRecord}
                                                        onSelect={() => {
                                                            if (!record) return;
                                                            onRenameRequest(record);
                                                        }}
                                                    >
                                                        Rename
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        disabled={!hasRecord}
                                                        onSelect={() => {
                                                            if (!record) return;
                                                            onDuplicate(record.id);
                                                        }}
                                                    >
                                                        Duplicate
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        className="text-destructive"
                                                        disabled={!hasRecord}
                                                        onSelect={() => {
                                                            if (!record) return;
                                                            onDeleteRequest(record);
                                                        }}
                                                    >
                                                        Delete
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Showing {filtered.length} transcription{filtered.length === 1 ? "" : "s"}</span>
                <Button variant="ghost" size="sm" className="gap-1" onClick={() => alert("Load more (stub)")}>
                    Load more
                    <ArrowRight className="h-3 w-3" />
                </Button>
            </div>
        </div>
    );
}
