"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Mic, NotebookPen, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useTranscriptionLauncher } from "@/lib/transcription/use-launcher";
import { useClasses } from "@/lib/classes/provider";
import { trackEvent } from "@/lib/analytics/tracker";
import { EVENTS } from "@/lib/analytics/events";
import { cn } from "@/lib/utils";

export default function NewTranscriptionPage() {
  const router = useRouter();
  const { launch, launching, dialog } = useTranscriptionLauncher();
  const { classes } = useClasses();

  // Manual entry state
  const [manualTitle, setManualTitle] = React.useState("");
  const [manualClassId, setManualClassId] = React.useState<string | undefined>();
  const [manualNotes, setManualNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  // Character count and validation
  const charCount = manualNotes.length;
  const minChars = 100;
  const isValid = manualTitle.trim().length > 0 && charCount >= minChars;

  const handleSaveNote = React.useCallback(async () => {
    if (!isValid) return;

    setSaving(true);
    setError(null);
    const startTime = Date.now();

    try {
      if (!window.transcriptStorage) {
        throw new Error('Transcript storage not available');
      }

      const result = await window.transcriptStorage.saveNoteWithAI({
        title: manualTitle.trim(),
        classId: manualClassId || null,
        text: manualNotes.trim(),
      });

      if (result.success && result.record) {
        // Track analytics
        trackEvent(EVENTS.MANUAL_NOTE_CREATED, {
          has_class: !!manualClassId,
          class_id: manualClassId,
          text_length: manualNotes.length,
          segment_count: result.segmentCount,
          ai_success: result.aiSuccess,
          processing_time_ms: Date.now() - startTime,
        });

        // Navigate to view page
        router.push(`/transcriptions/view?id=${result.record.id}`);
      } else {
        setError(result.error || 'Failed to save note');
      }
    } catch (err) {
      console.error('Failed to save note:', err);
      setError('An unexpected error occurred');
    } finally {
      setSaving(false);
    }
  }, [isValid, manualTitle, manualClassId, manualNotes, router]);

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
      {dialog}
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Start a transcription</h1>
        <p className="text-sm text-muted-foreground">
          Launch the overlay to capture a live lecture or create a manual note with AI-generated summary.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Live capture card */}
        <Card>
          <CardHeader className="space-y-2">
            <CardTitle className="flex items-center gap-2 text-xl">
              <Mic className="h-5 w-5 text-primary" />
              Live capture
            </CardTitle>
            <CardDescription>
              Opens the always-on-top overlay. Make sure the microphone input is ready before you start.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button onClick={launch} disabled={launching} aria-busy={launching} size="lg" className="w-full">
              {launching ? "Starting capture…" : "Launch transcription overlay"}
            </Button>
            <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
              <ul className="list-inside list-disc space-y-1">
                <li>Overlay starts recording immediately and streams the transcript in real time.</li>
                <li>Use the overlay controls to pause, bookmark segments, or send them to AI assistants.</li>
                <li>
                  Sessions automatically appear under <Badge variant="secondary">Recents</Badge> once they finish.
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>

        {/* Manual entry card */}
        <Card>
          <CardHeader className="space-y-2">
            <CardTitle className="flex items-center gap-2 text-xl">
              <NotebookPen className="h-5 w-5 text-primary" />
              Manual notes
            </CardTitle>
            <CardDescription>
              Type or paste your notes. AI will generate a summary, key points, and action items.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Title field */}
            <div className="grid gap-2">
              <Label htmlFor="manual-title">Title</Label>
              <Input
                id="manual-title"
                value={manualTitle}
                placeholder="Lecture notes, meeting summary, etc."
                onChange={(e) => setManualTitle(e.target.value)}
                disabled={saving}
              />
            </div>

            {/* Class selector */}
            <div className="grid gap-2">
              <Label htmlFor="manual-class">Class (optional)</Label>
              <Select
                value={manualClassId ?? "__unassigned"}
                onValueChange={(value) => setManualClassId(value === "__unassigned" ? undefined : value)}
                disabled={saving}
              >
                <SelectTrigger id="manual-class">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__unassigned">Unassigned</SelectItem>
                  {classes.map((cls) => (
                    <SelectItem key={cls.id} value={cls.id}>
                      {cls.code} — {cls.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Note content */}
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="manual-notes">Note content</Label>
                <span
                  className={cn(
                    "text-xs",
                    charCount < minChars ? "text-muted-foreground" : "text-emerald-600"
                  )}
                >
                  {charCount} / {minChars} characters {charCount < minChars && "(minimum)"}
                </span>
              </div>
              <Textarea
                id="manual-notes"
                value={manualNotes}
                onChange={(e) => setManualNotes(e.target.value)}
                placeholder="Type or paste your notes here. At least 100 characters required for AI processing."
                rows={12}
                disabled={saving}
                className="resize-none"
              />
            </div>

            {/* Save button */}
            <Button
              type="button"
              disabled={!isValid || saving}
              onClick={handleSaveNote}
              className="w-full"
              size="lg"
            >
              {saving ? (
                <>
                  <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Generating AI summary...
                </>
              ) : (
                "Save and Generate Summary"
              )}
            </Button>

            {/* Error message */}
            {error && <p className="text-sm text-destructive">{error}</p>}

            {/* Processing hint */}
            {saving && (
              <p className="text-xs text-muted-foreground text-center">
                This may take 30-60 seconds for longer notes. Please wait...
              </p>
            )}

            <Separator />

            {/* Info message */}
            <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
              <Shield className="mt-0.5 h-4 w-4 text-primary" />
              <div>
                Notes are saved as full transcriptions with AI-generated summaries, key points, and action items.
                They&apos;re stored locally and can be queried using AI chat.
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
