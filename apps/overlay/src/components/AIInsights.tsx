import { useState, useEffect, useRef } from 'react';
import { MoreVertical, EyeOff, FileText } from 'lucide-react';
import { ScrollArea } from './ui/scroll-area';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import type { AIUpdate } from '../types/electron';

interface AIInsightsProps {
  latestUpdate: AIUpdate | null;
  isProcessing: boolean;
  onHide?: () => void;
}

interface InsightCard {
  id: string;
  content: string;
  timestamp: Date;
  documentContextUsed?: boolean;
  documentSegmentCount?: number;
  isFirstSummary?: boolean;
}

// Simple markdown parser for bold text
function parseMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={index} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

export function AIInsights({
  latestUpdate,
  isProcessing,
  onHide,
}: AIInsightsProps) {
  const [insights, setInsights] = useState<InsightCard[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastSummaryRef = useRef<string>('');

  // Add new insights when summary changes (don't replace, stack them)
  useEffect(() => {
    const summary = latestUpdate?.summary;
    if (summary && summary !== lastSummaryRef.current && summary.trim()) {
      lastSummaryRef.current = summary;
      const newInsight: InsightCard = {
        id: `insight-${Date.now()}`,
        content: summary,
        timestamp: new Date(),
        documentContextUsed: latestUpdate?.documentContextUsed,
        documentSegmentCount: latestUpdate?.documentSegmentCount,
        isFirstSummary: latestUpdate?.isFirstSummary,
      };
      setInsights(prev => [...prev, newInsight]);
    }
  }, [latestUpdate]);

  // Auto-scroll to latest
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [insights]);

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/10 shrink-0 h-10">
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-semibold tracking-wider text-white/90 uppercase font-heading">AI Insights</span>

          {isProcessing && (
            <div className="flex items-center gap-2 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20">
              <div className="size-1.5 rounded-full bg-amber-400 animate-pulse" />
              <span className="text-[10px] text-amber-400 font-medium">Processing...</span>
            </div>
          )}
        </div>

        {/* 3-dot menu */}
        <div className="flex items-center gap-2">
          {insights.length > 0 && (
            <span className="text-[10px] text-white/40">{insights.length} insights</span>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-1 rounded hover:bg-white/10 transition-colors">
                <MoreVertical className="h-3.5 w-3.5 text-white/50" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-[#1e2227] border-white/10 min-w-[140px]">
              <DropdownMenuItem
                onClick={onHide}
                className="text-[11px] text-white/80 hover:bg-white/10 cursor-pointer"
              >
                <EyeOff className="h-3.5 w-3.5 mr-2" />
                Hide Panel
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div ref={scrollRef} className="p-3 space-y-3">
          {insights.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full min-h-[150px] text-center">
              <div className="size-10 rounded-full bg-white/5 flex items-center justify-center mb-3">
                <svg className="size-5 text-white/30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <p className="text-white/40 text-[11px]">AI insights will appear here</p>
              <p className="text-white/25 text-[10px] mt-1">Start recording to generate insights</p>
            </div>
          ) : (
            insights.map((insight, index) => {
              const isLatest = index === insights.length - 1;
              const hasDocumentContext = insight.documentContextUsed;

              return (
                <div
                  key={insight.id}
                  className={cn(
                    "rounded-lg border bg-white/[0.02] p-3 transition-all",
                    isLatest
                      ? "border-blue-500/30 bg-blue-500/5"
                      : hasDocumentContext
                      ? "border-amber-500/20 bg-amber-500/[0.02]"
                      : "border-white/5",
                    hasDocumentContext && "border-l-2 border-l-amber-500/40"
                  )}
                >
                  {/* Card header */}
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className={cn(
                        "size-1.5 rounded-full",
                        isLatest ? "bg-blue-400" : "bg-white/30"
                      )} />
                      <span className="text-[9px] font-medium text-white/40 uppercase tracking-wide">
                        Insight #{index + 1}
                      </span>
                      {hasDocumentContext && (
                        <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/20">
                          <FileText className="size-2.5 text-amber-400" />
                          <span className="text-[8px] text-amber-400 font-medium">
                            {insight.isFirstSummary ? 'Document Intro' : `Doc (${insight.documentSegmentCount})`}
                          </span>
                        </div>
                      )}
                    </div>
                    <span className="text-[9px] text-white/30">
                      {formatTime(insight.timestamp)}
                    </span>
                  </div>

                  {/* Card content */}
                  <p className="text-[12px] leading-relaxed text-white/80">
                    {parseMarkdown(insight.content)}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
