"use client";

import * as React from "react";
import { Sparkles, MessageSquare, FileText, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

type AIResponsePreviewProps = {
    guidelines: string;
    includeActionItems: boolean;
    emphasiseKeyTerms: boolean;
    showRelevantSegments: boolean;
    className?: string;
};

// Simple markdown parser for bold text
function parseMarkdown(text: string): React.ReactNode[] {
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, index) => {
        if (part.startsWith("**") && part.endsWith("**")) {
            return (
                <strong key={index} className="font-semibold text-foreground">
                    {part.slice(2, -2)}
                </strong>
            );
        }
        return part;
    });
}

export function AIResponsePreview({
    guidelines,
    includeActionItems,
    emphasiseKeyTerms,
    showRelevantSegments,
    className,
}: AIResponsePreviewProps) {
    const [activeTab, setActiveTab] = React.useState<"summary" | "chat">("summary");

    // Generate mock AI response based on settings
    const mockSummaryResponse = React.useMemo(() => {
        const hasStructure = /section|bullet|point/i.test(guidelines);
        const hasEmphasis = /highlight|bold|explicit/i.test(guidelines);
        const hasDefinitions = /definition|equation|formula/i.test(guidelines);

        let response = "";

        if (hasStructure) {
            response += "**Key Concepts**\n";
            response += "• Newton's Second Law: Relationship between force, mass, and acceleration\n\n";
        } else {
            response += "The lecture covered Newton's Second Law—the relationship between force, mass, and acceleration. ";
        }

        if (hasDefinitions || hasEmphasis) {
            response += "**Definition:** F = ma (Force equals mass times acceleration)\n\n";
        } else {
            response += "The formula F=ma was introduced. ";
        }

        if (includeActionItems) {
            response += "**Action Items**\n";
            response += "• Complete problems 1-5\n";
            response += "• Due: Friday\n";
        }

        return response.trim();
    }, [guidelines, includeActionItems]);

    const mockKeywords = React.useMemo(() => {
        if (!emphasiseKeyTerms) return [];
        return ["Newton's Second Law", "F=ma", "Force", "Mass", "Acceleration"];
    }, [emphasiseKeyTerms]);

    return (
        <div
            className={cn(
                "rounded-2xl overflow-hidden",
                // Glass border effect with elevation
                "bg-background/80 backdrop-blur-sm",
                "border-4 border-white/20 dark:border-white/10",
                "shadow-xl shadow-black/10 dark:shadow-black/30",
                "ring-1 ring-black/5 dark:ring-white/5",
                className
            )}
        >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-muted/30">
                <div className="flex items-center gap-3">
                    <span className="text-[11px] font-bold tracking-wider text-foreground/80 uppercase">
                        AI Output Preview
                    </span>
                </div>
                <span className="text-[10px] text-muted-foreground">Live mockup</span>
            </div>

            {/* Tab Switcher */}
            <div className="flex border-b border-border">
                <button
                    onClick={() => setActiveTab("summary")}
                    className={cn(
                        "flex-1 px-4 py-2.5 text-[11px] font-medium transition-colors",
                        activeTab === "summary"
                            ? "text-foreground bg-background"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted/30"
                    )}
                >
                    <FileText className="inline h-3.5 w-3.5 mr-1.5 -mt-0.5" />
                    Live Summary
                </button>
                <button
                    onClick={() => setActiveTab("chat")}
                    className={cn(
                        "flex-1 px-4 py-2.5 text-[11px] font-medium transition-colors",
                        activeTab === "chat"
                            ? "text-foreground bg-background"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted/30"
                    )}
                >
                    <MessageSquare className="inline h-3.5 w-3.5 mr-1.5 -mt-0.5" />
                    Chat Response
                </button>
            </div>

            {/* Content */}
            <div className="p-3 space-y-3 bg-muted/20">
                {activeTab === "summary" ? (
                    <>
                        {/* Latest Insight Card */}
                        <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                            {/* Card header */}
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                    <div className="size-1.5 rounded-full bg-primary" />
                                    <span className="text-[9px] font-medium text-muted-foreground uppercase tracking-wide">
                                        Latest Insight
                                    </span>
                                </div>
                                <span className="text-[9px] text-muted-foreground">Just now</span>
                            </div>

                            {/* Card content */}
                            <div className="text-[12px] leading-relaxed text-foreground/80 space-y-2">
                                {mockSummaryResponse.split("\n").map((line, i) => {
                                    if (!line.trim()) return null;
                                    if (line.startsWith("**") && line.endsWith("**")) {
                                        return (
                                            <p key={i} className="font-semibold text-foreground mt-2 first:mt-0">
                                                {line.replace(/\*\*/g, "")}
                                            </p>
                                        );
                                    }
                                    if (line.startsWith("**") && line.includes(":**")) {
                                        const [label, rest] = line.split(":**");
                                        return (
                                            <p key={i} className="mt-1">
                                                <span className="font-semibold text-foreground">{label.replace(/\*\*/g, "")}:</span>
                                                <code className="ml-1.5 px-1.5 py-0.5 rounded bg-muted text-[11px] font-mono text-primary">
                                                    {rest?.replace(/\*\*/g, "").trim()}
                                                </code>
                                            </p>
                                        );
                                    }
                                    if (line.startsWith("•")) {
                                        return (
                                            <p key={i} className="text-muted-foreground pl-2">
                                                {line}
                                            </p>
                                        );
                                    }
                                    return <span key={i}>{parseMarkdown(line)}</span>;
                                })}
                            </div>
                        </div>

                        {/* Previous Insight Card (dimmer) */}
                        <div className="rounded-lg border border-border bg-muted/30 p-3">
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                    <div className="size-1.5 rounded-full bg-muted-foreground/30" />
                                    <span className="text-[9px] font-medium text-muted-foreground uppercase tracking-wide">
                                        Insight #1
                                    </span>
                                </div>
                                <span className="text-[9px] text-muted-foreground">2 min ago</span>
                            </div>
                            <p className="text-[12px] leading-relaxed text-muted-foreground">
                                Today&rsquo;s lecture introduces fundamental physics concepts from Chapter 3...
                            </p>
                        </div>

                        {/* Keywords Section */}
                        {emphasiseKeyTerms && mockKeywords.length > 0 && (
                            <div className="pt-2 border-t border-border">
                                <div className="flex items-center gap-2 mb-2">
                                    <Sparkles className="h-3 w-3 text-amber-500" />
                                    <span className="text-[9px] font-medium text-muted-foreground uppercase tracking-wide">
                                        Key Terms Extracted
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {mockKeywords.map((kw) => (
                                        <span
                                            key={kw}
                                            className="px-2 py-0.5 rounded text-[10px] bg-amber-500/10 text-amber-600 border border-amber-500/20"
                                        >
                                            {kw}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </>
                ) : (
                    <div className="space-y-3">
                        {/* User Message Bubble - aligned right */}
                        <div className="flex justify-end">
                            <div className="max-w-[85%] rounded-lg px-3 py-2 bg-primary/20 border border-primary/30 text-foreground">
                                <p className="text-[11px] leading-relaxed">
                                    What formula did the professor mention?
                                </p>
                            </div>
                        </div>

                        {/* AI Response Bubble - aligned left */}
                        <div className="flex justify-start">
                            <div className="max-w-[85%] rounded-lg px-3 py-2 bg-muted/30 border border-border text-foreground/85">
                                <p className="text-[11px] leading-relaxed">
                                    The professor introduced <strong className="text-foreground">Newton&rsquo;s Second Law</strong>:{" "}
                                    <code className="px-1 py-0.5 rounded bg-muted text-[10px] font-mono text-primary">
                                        F = ma
                                    </code>{" "}
                                    (Force equals mass times acceleration).
                                </p>

                                {/* Snippets section inside AI bubble */}
                                {showRelevantSegments && (
                                    <div className="mt-2 space-y-1 border-t border-border pt-2">
                                        <p className="text-[9px] text-muted-foreground">Relevant segments:</p>
                                        <ul className="space-y-1">
                                            <li className="text-[9px] text-muted-foreground bg-muted/50 p-1.5 rounded">
                                                • [00:12] &ldquo;Force equals mass times acceleration...&rdquo;
                                            </li>
                                            <li className="text-[9px] text-muted-foreground bg-muted/50 p-1.5 rounded">
                                                • [01:23] &ldquo;This formula F=ma is fundamental...&rdquo;
                                            </li>
                                        </ul>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Typing indicator */}
                        <div className="flex justify-start">
                            <div className="bg-muted/30 border border-border rounded-lg px-3 py-2">
                                <div className="flex items-center gap-1">
                                    <div className="size-1.5 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                    <div className="size-1.5 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                    <div className="size-1.5 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Active Settings Footer */}
            <div className="px-4 py-3 border-t border-border bg-muted/30">
                <p className="text-[9px] font-medium text-muted-foreground uppercase tracking-wide mb-2">
                    Active Settings
                </p>
                <div className="flex flex-wrap gap-1.5">
                    <ImpactBadge
                        active={guidelines.length > 20}
                        label="Custom Guidelines"
                        icon={<FileText className="h-2.5 w-2.5" />}
                    />
                    <ImpactBadge
                        active={includeActionItems}
                        label="Action Items"
                        icon={<Zap className="h-2.5 w-2.5" />}
                    />
                    <ImpactBadge
                        active={emphasiseKeyTerms}
                        label="Key Terms"
                        icon={<Sparkles className="h-2.5 w-2.5" />}
                    />
                </div>
            </div>
        </div>
    );
}

function ImpactBadge({
    active,
    label,
    icon,
}: {
    active: boolean;
    label: string;
    icon: React.ReactNode;
}) {
    return (
        <span
            className={cn(
                "inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium transition-colors",
                active
                    ? "bg-primary/10 text-primary border border-primary/20"
                    : "bg-muted text-muted-foreground border border-border"
            )}
        >
            {icon}
            {label}
            {active && <span className="ml-0.5 w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />}
        </span>
    );
}
