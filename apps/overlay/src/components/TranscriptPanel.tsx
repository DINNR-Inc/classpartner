import { useEffect, useRef, useMemo } from 'react';
import { Wand2, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { TranscriptSegment } from '../hooks/useTranscription';

interface TranscriptPanelProps {
  interimText: string;
  finalSegments: TranscriptSegment[];
  isRecording: boolean;
  isCleaningUp?: boolean;
  getCleanedText?: (timeKey: string) => string | undefined;
  isBlockCleaned?: (timeKey: string) => boolean;
}

interface GroupedSegment {
  timestamp: string;
  timeKey: string;
  text: string;
  cleanedText?: string;
  isCleaned: boolean;
  isLive: boolean;
}

export function TranscriptPanel({
  interimText,
  finalSegments,
  isRecording,
  isCleaningUp = false,
  getCleanedText,
  isBlockCleaned,
}: TranscriptPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new content is added
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [finalSegments, interimText]);

  // Group segments by minute using their actual timestamps
  const groupedSegments = useMemo(() => {
    if (finalSegments.length === 0) return [];

    // Group raw segments by minute based on their actual timestamps
    const groups: GroupedSegment[] = [];
    let currentMinuteKey = '';
    let currentGroup: { timestamp: string; timeKey: string; texts: string[] } | null = null as { timestamp: string; timeKey: string; texts: string[] } | null;

    finalSegments.forEach((segment) => {
      // Use the segment's actual timestamp
      const segmentTime = new Date(segment.timestamp);
      const minuteKey = `${segmentTime.getHours().toString().padStart(2, '0')}:${segmentTime.getMinutes().toString().padStart(2, '0')}`;
      const timeString = segmentTime.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });

      if (minuteKey !== currentMinuteKey) {
        // Save previous group if exists
        if (currentGroup && currentGroup.texts.length > 0) {
          const rawText = currentGroup.texts.join(' ');
          const cleanedText = getCleanedText?.(currentGroup.timeKey);
          const isCleaned = isBlockCleaned?.(currentGroup.timeKey) ?? false;

          groups.push({
            timestamp: currentGroup.timestamp,
            timeKey: currentGroup.timeKey,
            text: isCleaned && cleanedText ? cleanedText : rawText,
            cleanedText,
            isCleaned,
            isLive: false,
          });
        }
        // Start new group
        currentMinuteKey = minuteKey;
        currentGroup = {
          timestamp: timeString,
          timeKey: minuteKey,
          texts: [segment.text],
        };
      } else {
        // Add to current group
        if (currentGroup) {
          currentGroup.texts.push(segment.text);
        }
      }
    });

    // Add remaining group (mark as live if recording)
    if (currentGroup && currentGroup.texts.length > 0) {
      const rawText = currentGroup.texts.join(' ');
      // Current/live block is never cleaned (it's still being added to)
      groups.push({
        timestamp: currentGroup.timestamp,
        timeKey: currentGroup.timeKey,
        text: rawText,
        isCleaned: false,
        isLive: isRecording,
      });
    }

    return groups;
  }, [finalSegments, isRecording, getCleanedText, isBlockCleaned]);

  // Format text with markdown-like syntax
  const formatText = (text: string) => {
    // Bold: **text**
    let formatted = text.replace(/\*\*([^*]+)\*\*/g, '<strong class="text-blue-400 font-semibold">$1</strong>');

    // Code: `text`
    formatted = formatted.replace(/`([^`]+)`/g, '<code class="bg-white/10 px-1 py-0.5 rounded text-[11px] font-mono text-emerald-400">$1</code>');

    // Italic: *text* (single asterisks, but not if already bold)
    formatted = formatted.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em class="text-white/80">$1</em>');

    return formatted;
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/10 shrink-0 h-10">
        <span className="text-[11px] font-semibold tracking-wider text-white/90 uppercase font-heading">Live Transcript</span>
        <div className="flex items-center gap-2">
          {/* Cleanup indicator */}
          {isCleaningUp && (
            <div className="flex items-center gap-1.5 text-amber-400">
              <Wand2 className="size-3 animate-pulse" />
              <span className="text-[9px]">Formatting...</span>
            </div>
          )}
          {/* Recording indicator */}
          {isRecording && (
            <div className="flex items-center gap-1.5">
              <div className="size-1.5 rounded-full bg-red-500 animate-pulse" />
              <span className="text-[10px] text-red-400 font-medium">REC</span>
            </div>
          )}
        </div>
      </div>

      {/* Scrollable content area */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto overflow-x-hidden"
      >
        {finalSegments.length === 0 && !interimText ? (
          <div className="flex flex-col items-center justify-center h-full min-h-[200px] text-center p-4">
            <p className="text-white/50 italic text-[11px]">
              Ready for transcription...
            </p>
            <p className="text-white/30 text-[10px] mt-2">
              Press the record button to start
            </p>
          </div>
        ) : (
          <div className="py-4 space-y-6">
            {groupedSegments.map((group, groupIndex) => (
              <div key={group.timeKey + groupIndex} className="px-4">
                {/* Timestamp badge */}
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-[10px] text-white/40 bg-white/5 px-2 py-0.5 rounded">
                    {group.timestamp}
                  </span>

                  {/* Status indicators */}
                  {group.isLive ? (
                    <span className="flex items-center gap-1 text-[10px] text-red-400">
                      <span className="size-1.5 rounded-full bg-red-500 animate-pulse" />
                      LIVE
                    </span>
                  ) : group.isCleaned ? (
                    <span className="flex items-center gap-1 text-[10px] text-emerald-400">
                      <Check className="size-3" />
                      <span className="text-[9px]">Cleaned</span>
                    </span>
                  ) : null}
                </div>

                {/* Segment content */}
                <div
                  className={cn(
                    "text-[14px] leading-relaxed text-white/90",
                    group.isLive && "border-l-2 border-red-500/50 pl-3",
                    group.isCleaned && "border-l-2 border-emerald-500/30 pl-3"
                  )}
                  dangerouslySetInnerHTML={{ __html: formatText(group.text) }}
                />
              </div>
            ))}

            {/* Live interim text */}
            {interimText && (
              <div className="px-4">
                <div className="text-[14px] leading-relaxed text-white/50 italic border-l-2 border-amber-500/50 pl-3">
                  {interimText}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
