import * as React from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Area, AreaChart, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis } from "recharts";
import { ArrowRight } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { ClassDashboardDetail, ClassStats, Note, Session } from "@/lib/types/class-dashboard";
import {
    SummaryCard,
    StatusDot,
    EmptyState,
    MetaRow,
    formatDuration,
    formatRelative,
    weekdayName
} from "./shared";

type OverviewProps = {
    stats: ClassStats;
    recentSessions: Session[];
    pinnedNotes: Note[];
    allNotesCount: number;
    classInfo: ClassDashboardDetail["classInfo"];
};

export function ClassOverviewPanel({ stats, recentSessions, pinnedNotes, allNotesCount, classInfo }: OverviewProps) {
    const [range, setRange] = React.useState<"8w" | "6m">("8w");
    const chartData = stats.weeklyTimeSeries.map((point) => ({
        date: format(new Date(point.date), "MMM d"),
        minutes: point.minutes,
        hours: Math.round((point.minutes / 60) * 10) / 10,
    }));

    const totalHours = Math.round((stats.totalMinutes / 60) * 10) / 10;
    const avgMinutes = Math.round(stats.avgSessionMinutes);

    return (
        <div className="grid gap-6">
            <div className="grid gap-4 md:grid-cols-3">
                <SummaryCard
                    title="Total hours"
                    value={`${totalHours.toLocaleString()} h`}
                    helper="vs. last 8 weeks"
                    trend="up"
                />
                <SummaryCard
                    title="Session count"
                    value={stats.sessionCount.toString()}
                    helper={stats.lastSessionAt ? `Last session ${formatRelative(stats.lastSessionAt)}` : "No sessions yet"}
                    trend="steady"
                />
                <SummaryCard title="Avg. session" value={`${avgMinutes} min`} helper="Adjusted weekly" trend="neutral" />
            </div>

            <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
                <Card className="border-2 border-border shadow-[0_2px_8px_rgba(0,0,0,0.04),0_1px_2px_rgba(0,0,0,0.06),inset_0_1px_0_rgba(255,255,255,0.1)] gap-0">
                    <CardHeader className="border-b border-border pb-0">
                        <CardTitle className="text-2xl font-light" style={{ fontFamily: '"Work Sans", sans-serif' }}>Recent sessions</CardTitle>
                        <CardDescription className="text-sm mt-0.5">Latest captures for this class</CardDescription>
                    </CardHeader>
                    <CardContent className="p-0">
                        {recentSessions.length === 0 ? (
                            <div className="px-6">
                                <EmptyState message="No transcriptions yet" ctaHref={`/transcriptions/new?classId=${classInfo.id}`} />
                            </div>
                        ) : (
                            <div className="divide-y divide-border/50">
                                {recentSessions.map((session) => (
                                    <Link
                                        key={session.id}
                                        href={`/transcriptions/view?id=${session.id}`}
                                        className="flex items-center justify-between px-6 py-4 hover:bg-muted/30 transition-colors group"
                                    >
                                        <div className="flex items-center gap-4 flex-1 min-w-0">
                                            <StatusDot status={session.status} />
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate">
                                                    {session.title}
                                                </p>
                                                <div className="flex items-center gap-3 mt-1">
                                                    <p className="text-xs text-muted-foreground">
                                                        {format(new Date(session.date), "dd MMM yyyy")}
                                                    </p>
                                                    <span className="text-xs text-muted-foreground">·</span>
                                                    <p className="text-xs text-muted-foreground">
                                                        {formatDuration(session.durationMinutes)}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                        <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                                    </Link>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>

                <div className="grid gap-6">
                    <Card className="border-2 border-border shadow-[0_2px_8px_rgba(0,0,0,0.04),0_1px_2px_rgba(0,0,0,0.06),inset_0_1px_0_rgba(255,255,255,0.1)]">
                        <CardHeader className="pb-4">
                            <CardTitle className="text-2xl font-light" style={{ fontFamily: '"Work Sans", sans-serif' }}>Pinned notes</CardTitle>
                            <CardDescription className="text-sm mt-0.5">
                                {pinnedNotes.length} / {allNotesCount} notes highlighted for quick access
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {pinnedNotes.length === 0 ? (
                                <EmptyState
                                    message="No pinned notes yet"
                                    ctaHref={`/classes/workspace?classId=${classInfo.id}&tab=notes`}
                                    ctaLabel="Open notes tab"
                                />
                            ) : (
                                pinnedNotes.slice(0, 4).map((note) => (
                                    <Link
                                        key={note.id}
                                        href={`/notes/${note.id}?classId=${classInfo.id}`}
                                        className="block rounded-lg border border-border/70 bg-card/60 p-3 transition hover:border-primary/40"
                                    >
                                        <p className="text-sm font-medium">{note.title}</p>
                                        <p className="text-xs text-muted-foreground">{formatRelative(note.createdAt)}</p>
                                    </Link>
                                ))
                            )}
                        </CardContent>
                    </Card>

                    <Card className="border-2 border-border shadow-[0_2px_8px_rgba(0,0,0,0.04),0_1px_2px_rgba(0,0,0,0.06),inset_0_1px_0_rgba(255,255,255,0.1)]">
                        <CardHeader className="pb-4">
                            <CardTitle className="text-2xl font-light" style={{ fontFamily: '"Work Sans", sans-serif' }}>Class details</CardTitle>
                            <CardDescription className="text-sm mt-0.5">Meta information and quick links</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3 text-sm text-muted-foreground">
                            {classInfo.metadata?.instructor ? (
                                <MetaRow label="Instructor" value={classInfo.metadata.instructor} />
                            ) : null}
                            {classInfo.metadata?.schedule ? (
                                <MetaRow
                                    label="Schedule"
                                    value={classInfo.metadata.schedule
                                        .map((slot) => `${weekdayName(slot.day)} ${slot.start}–${slot.end}`)
                                        .join(" · ")}
                                />
                            ) : null}
                            {classInfo.metadata?.defaultLanguage ? (
                                <MetaRow label="Default language" value={classInfo.metadata.defaultLanguage.toUpperCase()} />
                            ) : null}
                            {classInfo.metadata?.meetLink ? (
                                <MetaRow
                                    label="Meeting link"
                                    value={
                                        <a className="text-primary underline" href={classInfo.metadata.meetLink} target="_blank" rel="noreferrer">
                                            Join call
                                        </a>
                                    }
                                />
                            ) : null}
                            <MetaRow label="Created" value={format(new Date(classInfo.createdAt), "dd MMM yyyy")} />
                            <MetaRow label="Updated" value={format(new Date(classInfo.updatedAt), "dd MMM yyyy")} />
                        </CardContent>
                    </Card>
                </div>
            </div>

            <Card className="border-2 border-border shadow-[0_2px_8px_rgba(0,0,0,0.04),0_1px_2px_rgba(0,0,0,0.06),inset_0_1px_0_rgba(255,255,255,0.1)]">
                <CardHeader className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between pb-4">
                    <div>
                        <CardTitle className="text-2xl font-light" style={{ fontFamily: '"Work Sans", sans-serif' }}>Transcription activity</CardTitle>
                        <CardDescription className="text-sm mt-0.5">Minutes captured over the last 8 weeks</CardDescription>
                    </div>
                    <div className="flex items-center gap-2 rounded-full border border-border bg-muted p-1 text-xs">
                        <button
                            type="button"
                            className={cn(
                                "rounded-full px-3 py-1",
                                range === "8w" ? "bg-background font-medium text-foreground" : "text-muted-foreground"
                            )}
                            onClick={() => setRange("8w")}
                        >
                            Week
                        </button>
                        <button
                            type="button"
                            className={cn(
                                "rounded-full px-3 py-1",
                                range === "6m" ? "bg-background font-medium text-foreground" : "text-muted-foreground"
                            )}
                            onClick={() => setRange("6m")}
                        >
                            Month
                        </button>
                    </div>
                </CardHeader>
                <CardContent className="h-[260px]">
                    {chartData.every((point) => point.minutes === 0) ? (
                        <EmptyState message="No activity this period" />
                    ) : (
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={chartData} margin={{ top: 8, left: 10, right: 10, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="classArea" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.25} />
                                        <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <XAxis dataKey="date" axisLine={false} tickLine={false} fontSize={12} stroke="hsl(var(--muted-foreground))" />
                                <YAxis hide domain={[0, (dataMax: number) => Math.max(60, dataMax + 30)]} />
                                <RechartsTooltip
                                    cursor={{ strokeDasharray: "3 3" }}
                                    content={({ payload }) => {
                                        if (!payload?.length) return null;
                                        return (
                                            <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-sm">
                                                <p>{payload[0].payload.date}</p>
                                                <p className="font-medium">{payload[0].payload.minutes} min</p>
                                            </div>
                                        );
                                    }}
                                />
                                <Area type="monotone" dataKey="minutes" stroke="var(--primary)" fill="url(#classArea)" strokeWidth={2} />
                            </AreaChart>
                        </ResponsiveContainer>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
