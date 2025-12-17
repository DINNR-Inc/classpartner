import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { Session } from "@/lib/types/class-dashboard";

import { getIconByName } from "../AppearanceEditor";

export function ClassAvatar({ colour, code, icon }: { colour?: string; code?: string; icon?: string }) {
    const background = colour ?? "#6366f1";
    const Icon = icon ? getIconByName(icon) : null;

    return (
        <div
            aria-hidden
            className="flex h-12 w-12 items-center justify-center rounded-xl text-sm font-semibold text-white shadow-sm"
            style={{ background }}
        >
            {Icon ? <Icon className="h-6 w-6" /> : (code ?? "CL").slice(0, 2).toUpperCase()}
        </div>
    );
}

export function SummaryCard({ title, value, helper, trend }: { title: string; value: string; helper: string; trend: "up" | "steady" | "neutral" }) {
    return (
        <Card className="border border-border/50 bg-card/75 dark:bg-card/40 backdrop-blur-md shadow-sm transition-all duration-300 hover:bg-card/50">
            <CardContent className="px-6 py-5">
                <div className="space-y-2">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{title}</p>
                    <p className="text-4xl font-light tracking-tight" style={{ fontFamily: '"Work Sans", sans-serif' }}>{value}</p>
                    <div className="flex items-center justify-between pt-0.5">
                        <p className="text-sm text-muted-foreground">{helper}</p>
                        <div className="text-sm font-medium">
                            {trend === "up" ? <span className="text-emerald-500">↗ Trending</span> : trend === "steady" ? <span className="text-blue-500">→ Stable</span> : <span className="text-muted-foreground">–</span>}
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

export function StatusDot({ status }: { status: Session["status"] }) {
    const colours: Record<Session["status"], string> = {
        ready: "bg-emerald-500",
        processing: "bg-amber-500",
        failed: "bg-destructive",
    };
    return <span className={cn("h-2 w-2 rounded-full", colours[status])} aria-hidden />;
}

export function StatusBadge({ status }: { status: Session["status"] }) {
    const variants: Record<Session["status"], "secondary" | "outline" | "destructive"> = {
        ready: "secondary",
        processing: "outline",
        failed: "destructive",
    };
    const labels: Record<Session["status"], string> = {
        ready: "Ready",
        processing: "Processing",
        failed: "Failed",
    };
    return <Badge variant={variants[status]}>{labels[status]}</Badge>;
}

export function MetaRow({ label, value }: { label: string; value: React.ReactNode }) {
    return (
        <div className="flex items-start justify-between gap-3">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">{label}</span>
            <span className="text-sm text-foreground">{value}</span>
        </div>
    );
}

export function EmptyState({ message, ctaHref, ctaLabel }: { message: string; ctaHref?: string; ctaLabel?: string }) {
    return (
        <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center text-sm text-muted-foreground">
            <p>{message}</p>
            {ctaHref ? (
                <Button asChild variant="ghost" size="sm" className="gap-1">
                    <Link href={ctaHref}>
                        {ctaLabel ?? "Take action"}
                        <ArrowRight className="h-3 w-3" />
                    </Link>
                </Button>
            ) : null}
        </div>
    );
}

export function formatDuration(minutes: number) {
    if (!minutes) return "0 min";
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hrs === 0) return `${mins} min`;
    if (mins === 0) return `${hrs} hr${hrs > 1 ? "s" : ""}`;
    return `${hrs} hr ${mins} min`;
}

export function formatRelative(dateIso: string) {
    const diff = Date.now() - new Date(dateIso).getTime();
    const ONE_DAY = 1000 * 60 * 60 * 24;
    if (diff < ONE_DAY) return "Today";
    if (diff < ONE_DAY * 2) return "Yesterday";
    const days = Math.round(diff / ONE_DAY);
    return `${days} days ago`;
}

export function weekdayName(day: number) {
    const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return names[day] ?? "";
}
