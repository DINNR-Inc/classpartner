"use client";

import * as React from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowLeft, BookmarkCheck, Flag, MapPin, PenLine, MessageSquare, Clock, ChevronDown, ChevronRight, Download, FileText, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useDashboardData } from "@/lib/dashboard/provider";
import type { TranscriptionRecord } from "@/lib/dashboard/provider";
import { useClasses } from "@/lib/classes/provider";
import { MarkdownContent, MarkdownParagraph, MarkdownText } from "@/lib/utils/parse-markdown";
import { downloadAsText, downloadAsDocx, downloadAsPdf } from "@/lib/utils/transcript-export";

interface SourceSegment {
  id: string;
  text: string;
  startMs: number | null;
  endMs: number | null;
  source: "transcript" | "class" | "global";
  fileName: string | null;
  score: number | null;
}

interface QAInteraction {
  id: string;
  sessionId: string;
  recordId?: string;
  timestamp: number;
  question: string;
  answer: string;
  context?: string;
  markerMs?: number;
  metadata?: {
    relevantSegments?: SourceSegment[];
    segmentCount?: number;
    contextUsed?: boolean;
    streaming?: boolean;
  };
}

const STATUS_OPTIONS = [
  { value: "completed", label: "Mark as completed" },
  { value: "in-progress", label: "Resume in overlay" },
  { value: "draft", label: "Save as draft" },
];

// Format timestamp in MM:SS format
function formatTimestamp(ms: number | null): string {
  if (ms === null || ms === undefined) return "--:--";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

// Reusable collapsible section component
function CollapsibleSection({
  title,
  icon,
  count,
  children,
  defaultOpen = false,
  actions,
}: {
  title: string;
  icon?: React.ReactNode;
  count?: number;
  children: React.ReactNode;
  defaultOpen?: boolean;
  actions?: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = React.useState(defaultOpen);

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      className="w-full border-b border-border/40 last:border-0"
    >
      <div className="flex w-full items-center justify-between py-4">
        <CollapsibleTrigger asChild>
          <button className="flex w-full items-center gap-3 text-left hover:text-foreground/80 transition-colors group">
            <ChevronDown
              className={`h-4 w-4 flex-shrink-0 text-muted-foreground/70 transition-transform duration-200 group-hover:text-foreground ${isOpen ? "rotate-0" : "-rotate-90"
                }`}
            />
            <div className="flex items-center gap-2.5">
              {icon && <span className="text-muted-foreground group-hover:text-foreground transition-colors">{icon}</span>}
              <h2
                className="text-lg font-normal text-foreground"
                style={{ fontFamily: '"Work Sans", sans-serif' }}
              >
                {title}
              </h2>
              {count !== undefined && (
                <Badge variant="secondary" className="px-1.5 py-0 h-5 text-[10px] font-medium text-muted-foreground group-hover:text-foreground transition-colors">
                  {count}
                </Badge>
              )}
            </div>
          </button>
        </CollapsibleTrigger>
        {actions && <div className="ml-4 flex-shrink-0 flex items-center gap-2">{actions}</div>}
      </div>
      <CollapsibleContent className="pb-6 pt-2 data-[state=closed]:animate-collapse-up data-[state=open]:animate-collapse-down">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

export default function TranscriptionDetailClient({ id }: { id: string }) {
  const { transcriptions, updateTranscription } = useDashboardData();
  const { classes } = useClasses();
  const cachedRecord = transcriptions.find((tx) => tx.id === id);

  const [record, setRecord] = React.useState<TranscriptionRecord | undefined>(cachedRecord);
  const [summary, setSummary] = React.useState(record?.summary ?? "");
  const [saving, setSaving] = React.useState(false);
  const [isEditingSummary, setIsEditingSummary] = React.useState(false);
  const [qaInteractions, setQaInteractions] = React.useState<QAInteraction[]>([]);
  const [loadingQA, setLoadingQA] = React.useState(true);
  const [loadingRecord, setLoadingRecord] = React.useState(true);

  // Load full transcription record with content
  React.useEffect(() => {
    async function loadFullRecord() {
      if (!id || typeof window === 'undefined') {
        setLoadingRecord(false);
        return;
      }

      try {
        const result = await window.transcriptStorage?.getTranscription(id);

        if (result?.success && result.record) {
          const fullRecord = result.record as TranscriptionRecord;
          console.log('[TranscriptionDetail] Loaded record:', {
            success: result.success,
            hasContent: Boolean(fullRecord.content),
            hasFullText: Boolean(fullRecord.fullText),
            segmentsCount: fullRecord.segments?.length ?? 0,
            sessionId: fullRecord.sessionId,
          });

          setRecord(fullRecord);
          setSummary(fullRecord.summary ?? "");
        } else {
          console.warn('[TranscriptionDetail] Failed to load, using cached record');
          // Fallback to cached record if bridge call fails
          setRecord(cachedRecord);
        }
      } catch (error) {
        console.error('[TranscriptionDetail] Failed to load full transcription:', error);
        setRecord(cachedRecord);
      } finally {
        setLoadingRecord(false);
      }
    }

    loadFullRecord();
  }, [id, cachedRecord]);

  // Load Q&A interactions
  React.useEffect(() => {
    async function loadQAInteractions() {
      if (!record?.sessionId || typeof window === 'undefined') {
        setLoadingQA(false);
        return;
      }

      try {
        const result = await window.transcriptStorage?.getQABySession(record.sessionId);
        if (result?.success && result.interactions) {
          setQaInteractions(result.interactions);
        }
      } catch (error) {
        console.error('Failed to load Q&A interactions:', error);
      } finally {
        setLoadingQA(false);
      }
    }

    loadQAInteractions();
  }, [record?.sessionId]);

  // Handle both ISO string and timestamp formats - must be before early returns
  const createdAt = React.useMemo(() => {
    const date = record?.createdAt || cachedRecord?.createdAt;
    if (!date) return new Date();

    // If it's a number (timestamp), convert directly
    if (typeof date === 'number') {
      return new Date(date);
    }

    // If it's a string, parse as ISO
    try {
      return parseISO(date);
    } catch {
      return new Date();
    }
  }, [record?.createdAt, cachedRecord?.createdAt]);

  const isLostRecap = record?.tags?.includes("lost-recap");
  const relatedRecaps = React.useMemo(() => {
    if (!record?.sessionId) return [];
    return transcriptions
      .filter(
        (tx) =>
          tx.id !== record.id &&
          tx.sessionId === record.sessionId &&
          tx.tags?.includes("lost-recap")
      )
      .map((entry) => ({
        entry,
        payload: parseLostRecapContent(entry),
      }))
      .filter(
        (item): item is { entry: TranscriptionRecord; payload: LostRecapPayload } =>
          Boolean(item.payload)
      )
      .sort((a, b) => (a.payload.markerMs ?? 0) - (b.payload.markerMs ?? 0));
  }, [record?.id, record?.sessionId, transcriptions]);

  const transcriptParagraphs = React.useMemo(() => {
    if (!record) return [];

    const textFromSegments = record.segments
      ?.map((segment) => segment.text?.trim())
      .filter(Boolean)
      .join(" ");

    const fullText = textFromSegments || record.content || record.fullText || "";
    return splitTextIntoParagraphs(fullText, 90);
  }, [record]);

  if (loadingRecord) {
    return (
      <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
        <div className="rounded-xl border border-dashed border-border bg-muted/40 p-8 text-center">
          <h1 className="text-xl font-semibold">Loading transcription...</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Please wait while we load the full transcript and details.
          </p>
        </div>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
        <div className="rounded-xl border border-dashed border-border bg-muted/40 p-8 text-center">
          <h1 className="text-xl font-semibold">Transcript not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            The transcription you are looking for does not exist. It may have been removed.
          </p>
          <Button asChild className="mt-4">
            <Link href="/transcriptions">Back to all transcriptions</Link>
          </Button>
        </div>
      </div>
    );
  }

  const classInfo = record.classId ? classes.find((cls) => cls.id === record.classId) : undefined;
  const handleSave = async () => {
    setSaving(true);
    try {
      updateTranscription(record.id, {
        summary: summary.trim() || undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = (status: typeof record.status) => {
    updateTranscription(record.id, { status });
  };

  const toggleFlag = () => {
    updateTranscription(record.id, { flagged: !record.flagged });
  };

  const handleDownload = async (format: "txt" | "docx" | "pdf") => {
    try {
      const classCode = classInfo?.code;

      switch (format) {
        case "txt":
          await downloadAsText(record, classCode);
          break;
        case "docx":
          await downloadAsDocx(record, classCode);
          break;
        case "pdf":
          await downloadAsPdf(record, classCode);
          break;
      }
    } catch (error) {
      console.error(`Failed to download transcript as ${format}:`, error);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-6 p-6 pt-4 w-full max-w-6xl mx-auto">
      {/* Header Navigation */}
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground hover:text-foreground">
          <Link href="/transcriptions">
            <ArrowLeft className="mr-2 h-4 w-4" />
            All sessions
          </Link>
        </Button>
        <div className="flex items-center gap-2 ml-auto">
          <Badge variant="outline" className="text-xs capitalize font-medium">
            {record.status.replace("-", " ")}
          </Badge>
          {record.flagged && (
            <Badge variant="destructive" className="text-xs font-medium">
              Needs attention
            </Badge>
          )}
        </div>
      </div>

      {/* Main Title Section */}
      <header className="space-y-2">
        <h1
          className="text-3xl font-light tracking-tight text-foreground"
          style={{ fontFamily: '"Work Sans", sans-serif' }}
        >
          {record.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          Captured on {format(createdAt, "EEEE, dd MMM yyyy")} at {format(createdAt, "h:mm a")}
          {classInfo && (
            <>
              {" "}·{" "}
              <Link
                href={`/classes/workspace?classId=${classInfo.id}`}
                className="text-primary hover:underline underline-offset-4 font-medium"
              >
                {classInfo.code}
              </Link>
            </>
          )}
        </p>
      </header>

      <div className="lg:grid lg:grid-cols-[1fr_280px] lg:gap-8 flex flex-col gap-8">
        {/* Main Content - uses w-full to always take available space */}
        <div className="w-full">
          {/* Summary Section */}
          <CollapsibleSection
            title="Summary"
            actions={
              isEditingSummary ? (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsEditingSummary(false)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="default"
                    size="sm"
                    onClick={async () => {
                      await handleSave();
                      setIsEditingSummary(false);
                    }}
                    disabled={saving}
                  >
                    {saving ? "Saving…" : "Save"}
                  </Button>
                </>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsEditingSummary(true)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <PenLine className="mr-2 h-4 w-4" />
                  Edit
                </Button>
              )
            }
          >
            {isEditingSummary ? (
              <Textarea
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                rows={8}
                placeholder="Write your summary here. You can use **bold** and *italic* formatting."
                className="resize-none bg-muted/30 border-border/50 focus:border-primary/50 font-mono text-sm"
                autoFocus
              />
            ) : summary ? (
              <div className="rounded-xl bg-muted/20 border border-border/40 p-5">
                <MarkdownContent className="prose prose-sm max-w-none dark:prose-invert">
                  {summary}
                </MarkdownContent>
              </div>
            ) : (
              <div
                className="rounded-xl border border-dashed border-border/50 bg-muted/20 p-6 text-center cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => setIsEditingSummary(true)}
              >
                <p className="text-sm text-muted-foreground">
                  No summary yet. Click to add one.
                </p>
              </div>
            )}
          </CollapsibleSection>

          {/* Key Points as Badges */}
          {record.keyPoints?.length ? (
            <CollapsibleSection title="Key Points" count={record.keyPoints.length}>
              <div className="flex flex-wrap gap-2">
                {record.keyPoints.map((point, index) => (
                  <Badge
                    key={`${record.id}-kp-${index}`}
                    variant="secondary"
                    className="px-3 py-1.5 text-sm font-normal leading-relaxed whitespace-normal text-left max-w-full"
                  >
                    {point}
                  </Badge>
                ))}
              </div>
            </CollapsibleSection>
          ) : null}

          {/* Full Transcript - Right after summary */}
          <CollapsibleSection title="Transcript">
            {(record.content || record.fullText || record.segments?.length) ? (
              <div className="rounded-xl bg-muted/20 border border-border/40 p-6">
                <div className="max-h-[500px] overflow-y-auto pr-2 space-y-4 scrollbar-thin scrollbar-thumb-border scrollbar-track-transparent">
                  {transcriptParagraphs.length > 0 ? (
                    transcriptParagraphs.map((paragraph, idx) => (
                      <MarkdownParagraph
                        key={`paragraph-${idx}`}
                        className="text-sm leading-relaxed text-foreground/90"
                      >
                        {paragraph}
                      </MarkdownParagraph>
                    ))
                  ) : (
                    <MarkdownParagraph className="text-sm leading-relaxed text-foreground/90">
                      {record.content || record.fullText || ""}
                    </MarkdownParagraph>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border/50 bg-muted/20 p-8 text-center">
                <p className="text-sm text-muted-foreground">
                  The full transcript will appear here once the transcription is complete.
                </p>
              </div>
            )}
          </CollapsibleSection>



          {/* Action Items */}
          {record.actionItems?.length ? (
            <CollapsibleSection title="Action Items" count={record.actionItems.length}>
              <ul className="space-y-2">
                {record.actionItems.map((item, index) => (
                  <li key={`${record.id}-ai-${index}`} className="flex items-start gap-3 text-sm text-foreground/80">
                    <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary flex-shrink-0" />
                    <MarkdownText>{item}</MarkdownText>
                  </li>
                ))}
              </ul>
            </CollapsibleSection>
          ) : null}

          {/* Q&A Section */}
          {qaInteractions.length > 0 && (
            <CollapsibleSection
              title="Questions & Answers"
              icon={<MessageSquare className="h-5 w-5 text-muted-foreground" />}
              count={qaInteractions.length}
            >
              <div className="space-y-6">
                {qaInteractions.map((qa) => (
                  <div key={qa.id} className="space-y-3">
                    {/* User Question - Right aligned */}
                    <div className="flex justify-end">
                      <div className="max-w-[85%] space-y-1">
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                            You
                          </span>
                          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                            <Clock className="h-2.5 w-2.5" />
                            {qa.markerMs !== undefined ? formatMarkerClock(qa.markerMs) : format(new Date(qa.timestamp), "h:mma")}
                          </span>
                        </div>
                        <div className="rounded-2xl rounded-tr-sm bg-primary/15 border border-primary/20 px-4 py-3">
                          <p className="text-sm text-foreground">
                            {qa.question}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* AI Response - Left aligned */}
                    <div className="flex justify-start">
                      <div className="max-w-[85%] space-y-1">
                        <div className="flex items-center gap-2">
                          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-purple-600">
                            <span className="text-[9px] font-bold text-white">AI</span>
                          </div>
                          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                            Class Partner
                          </span>
                        </div>
                        <div className="rounded-2xl rounded-tl-sm bg-muted/40 border border-border/50 px-4 py-3">
                          <MarkdownParagraph className="text-sm leading-relaxed text-foreground/90">
                            {qa.answer}
                          </MarkdownParagraph>

                          {/* Source Segments Display */}
                          {qa.metadata?.relevantSegments && Array.isArray(qa.metadata.relevantSegments) && qa.metadata.relevantSegments.length > 0 && (
                            <div className="mt-3 pt-3 border-t border-border/30">
                              <details className="group">
                                <summary className="cursor-pointer text-[11px] text-muted-foreground hover:text-foreground transition-colors list-none flex items-center gap-1.5">
                                  <ChevronRight className="h-3 w-3 transition-transform group-open:rotate-90" />
                                  <span>
                                    Based on {qa.metadata.relevantSegments.length} source{qa.metadata.relevantSegments.length !== 1 ? "s" : ""}
                                  </span>
                                </summary>
                                <div className="mt-2 space-y-2 pl-4 border-l-2 border-border">
                                  {qa.metadata.relevantSegments.map((segment: SourceSegment, idx: number) => (
                                    <div
                                      key={segment.id || idx}
                                      className="text-[11px] p-2 rounded bg-muted/50 hover:bg-muted transition-colors"
                                    >
                                      {/* Source Type Badge */}
                                      <div className="flex items-center gap-2 mb-1">
                                        {segment.source === "class" && (
                                          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400">
                                            <FileText className="h-3 w-3" />
                                            {segment.fileName || "Class Material"}
                                          </span>
                                        )}
                                        {segment.source === "global" && (
                                          <span className="inline-flex items-center gap-1 text-[10px] text-purple-600 dark:text-purple-400">
                                            <BookOpen className="h-3 w-3" />
                                            Global Reference
                                          </span>
                                        )}
                                        {segment.source === "transcript" && segment.startMs !== null && (
                                          <span className="inline-flex items-center gap-1 text-[10px] text-blue-600 dark:text-blue-400">
                                            <Clock className="h-3 w-3" />
                                            {formatTimestamp(segment.startMs)} - {formatTimestamp(segment.endMs)}
                                          </span>
                                        )}
                                      </div>

                                      {/* Segment Text Preview */}
                                      <p className="text-muted-foreground leading-relaxed">
                                        {segment.text}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </details>
                            </div>
                          )}

                          {/* Fallback for old Q&A without segment data */}
                          {qa.metadata?.segmentCount !== undefined && (!qa.metadata.relevantSegments || !Array.isArray(qa.metadata.relevantSegments)) && (
                            <p className="mt-2 pt-2 border-t border-border/30 text-[11px] text-muted-foreground">
                              Based on {qa.metadata.segmentCount} relevant transcript segment{qa.metadata.segmentCount !== 1 ? "s" : ""}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CollapsibleSection>
          )}

          {loadingQA && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-muted-foreground animate-pulse" />
                <h2 className="text-sm text-muted-foreground">
                  Loading Q&A history...
                </h2>
              </div>
            </section>
          )}

          {/* Moments of Confusion */}
          {!isLostRecap && relatedRecaps.length > 0 && (
            <CollapsibleSection title="Moments of Confusion" count={relatedRecaps.length}>
              <div className="space-y-3">
                {relatedRecaps.map(({ entry: recap, payload }) => (
                  <div
                    key={recap.id}
                    className="rounded-xl bg-amber-500/5 border border-amber-500/20 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground">
                        Recap @ {formatMarkerClock(payload.markerMs)}
                      </p>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs h-7"
                        onClick={() => jumpToLostMoment(payload.markerMs, record.sessionId)}
                      >
                        Jump
                      </Button>
                    </div>
                    {payload.structured?.summary?.length ? (
                      <ul className="mt-2 space-y-1 text-sm text-foreground/70">
                        {payload.structured.summary.slice(0, 3).map((item, idx) => (
                          <li key={`${recap.id}-sum-${idx}`} className="flex items-start gap-2">
                            <span className="mt-2 h-1 w-1 rounded-full bg-amber-500 flex-shrink-0" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Recap saved — open it from the overlay for full detail.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </CollapsibleSection>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          {/* Quick Actions */}
          <div className="space-y-3">
            <h3
              className="text-sm font-medium uppercase tracking-wider text-muted-foreground"
            >
              Quick Actions
            </h3>
            <div className="space-y-2">
              {STATUS_OPTIONS.map((option) => (
                <Button
                  key={option.value}
                  variant={record.status === option.value ? "default" : "outline"}
                  className="w-full justify-start gap-2 h-9 text-sm"
                  onClick={() => handleStatusChange(option.value as typeof record.status)}
                >
                  <BookmarkCheck className="h-4 w-4" />
                  {option.label}
                </Button>
              ))}
              <Button
                variant={record.flagged ? "destructive" : "outline"}
                className="w-full justify-start gap-2 h-9 text-sm"
                onClick={toggleFlag}
              >
                <Flag className="h-4 w-4" />
                {record.flagged ? "Clear flag" : "Flag for review"}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-2 h-9 text-sm"
                  >
                    <Download className="h-4 w-4" />
                    Download transcript
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuItem onClick={() => handleDownload("pdf")}>
                    Download as PDF
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleDownload("docx")}>
                    Download as DOCX
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleDownload("txt")}>
                    Download as TXT
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Metadata */}
          <div className="space-y-3">
            <h3
              className="text-sm font-medium uppercase tracking-wider text-muted-foreground"
            >
              Session Info
            </h3>
            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Duration</span>
                <span className="font-medium text-foreground">{formatDuration(record.durationMinutes)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Words</span>
                <span className="font-medium text-foreground">{new Intl.NumberFormat("en-US").format(record.wordCount)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Segments</span>
                <span className="font-medium text-foreground">{record.segments?.length ?? 0}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Captured</span>
                <span className="font-medium text-foreground">{format(createdAt, "MMM d, yyyy")}</span>
              </div>

              {classInfo && (
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Class</span>
                  <Link
                    href={`/classes/workspace?classId=${classInfo.id}`}
                    className="flex items-center gap-1.5 font-medium text-primary hover:underline"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    {classInfo.code}
                  </Link>
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function formatDuration(minutes: number) {
  if (!minutes) return "—";
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return `${hrs} hr${hrs > 1 ? "s" : ""}`;
  return `${hrs} hr ${mins} min`;
}

type LostRecapPayload = {
  markerMs?: number;
  flaggedAt?: number;
  structured?: {
    summary?: string[];
    prerequisites?: string[];
    steps?: string[];
  };
};

function parseLostRecapContent(record: TranscriptionRecord): LostRecapPayload | null {
  if (!record.content) return null;
  try {
    const parsed = JSON.parse(record.content) as LostRecapPayload & { type?: string };
    if (parsed && (parsed.type === "lost-recap" || parsed.markerMs !== undefined)) {
      return parsed;
    }
  } catch {
    /* ignore */
  }
  return null;
}

function formatMarkerClock(ms?: number) {
  if (typeof ms !== "number" || ms < 0) return "—";
  const totalSeconds = Math.floor(ms / 1000);
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

function jumpToLostMoment(markerMs?: number, sessionId?: string) {
  if (typeof window === "undefined" || typeof markerMs !== "number") return;
  const bus = (window as unknown as { bus?: { jumpTo?: (detail: unknown) => void } }).bus;
  bus?.jumpTo?.({ startMs: markerMs, sessionId });
}

function splitTextIntoParagraphs(text: string, wordsPerParagraph: number): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];

  const words = cleaned.split(" ");
  const paragraphs: string[] = [];
  let current: string[] = [];

  for (const word of words) {
    current.push(word);
    if (current.length >= wordsPerParagraph) {
      paragraphs.push(current.join(" "));
      current = [];
    }
  }

  if (current.length) {
    paragraphs.push(current.join(" "));
  }

  return paragraphs;
}
