import { useState } from 'react';
import { MessageSquare, Sparkles, Loader2, ChevronDown, ChevronRight } from 'lucide-react';
import { ScrollArea } from './ui/scroll-area';
import AI_Prompt from './kokonutui/ai-prompt';
import { cn } from '@/lib/utils';

interface Message {
    id: string;
    type: 'user' | 'ai';
    content: string;
    snippets?: string[];
    error?: boolean;
}

interface SelfCheckItem {
    question: string;
    answer: string;
    revealed?: boolean;
}

interface WorkedExample {
    title: string;
    steps: string[];
    answer: string;
}

interface StructuredRecap {
    summary: string[];
    prerequisites?: string[];
    steps: string[];
    workedExample?: WorkedExample | null;
    selfCheck: SelfCheckItem[];
}

interface RecapItem {
    id: string;
    structured?: StructuredRecap;
    rawContent?: string;
    timestamp: Date;
    markerTime?: string;
}

interface TranscriptSegment {
    text: string;
    timestamp?: number;
}

interface ChatPanelProps {
    onQueryAI: (query: string) => Promise<{ success: boolean; answer?: string; snippets?: string; error?: string }>;
    isVisible: boolean;
    onToggle: () => void;
    transcriptSegments?: TranscriptSegment[];
}

type TabType = 'chat' | 'imlost';

export function ChatPanel({
    onQueryAI,
    isVisible,
    transcriptSegments = [],
}: ChatPanelProps) {
    const [activeTab, setActiveTab] = useState<TabType>('chat');
    const [messages, setMessages] = useState<Message[]>([]);
    const [isQuerying, setIsQuerying] = useState(false);
    const [recaps, setRecaps] = useState<RecapItem[]>([]);
    const [isGeneratingRecap, setIsGeneratingRecap] = useState(false);
    const [expandedSelfCheck, setExpandedSelfCheck] = useState<Record<string, boolean>>({});

    const handleAsk = async (message: string) => {
        if (!message.trim() || isQuerying) return;

        const userMessage: Message = {
            id: `user-${Date.now()}`,
            type: 'user',
            content: message.trim(),
        };

        setMessages(prev => [...prev, userMessage]);
        setIsQuerying(true);

        const result = await onQueryAI(message.trim());

        const aiMessage: Message = {
            id: `ai-${Date.now()}`,
            type: 'ai',
            content: result.success ? result.answer || '' : result.error || 'An error occurred',
            snippets: result.success && result.snippets ? result.snippets.split('\n').filter(Boolean) : undefined,
            error: !result.success,
        };

        setMessages(prev => [...prev, aiMessage]);
        setIsQuerying(false);
    };

    const handleGenerateRecap = async () => {
        if (isGeneratingRecap) return;

        setIsGeneratingRecap(true);

        try {
            // Get recent transcript text
            const recentSegments = transcriptSegments.slice(-20);
            const transcriptText = recentSegments.map(s => s.text).join(' ').trim();

            if (!transcriptText || transcriptText.length < 20) {
                const noContentRecap: RecapItem = {
                    id: `recap-${Date.now()}`,
                    rawContent: "Not enough transcript content yet. Keep recording and try again in a moment!",
                    timestamp: new Date(),
                };
                setRecaps(prev => [...prev, noContentRecap]);
                setIsGeneratingRecap(false);
                return;
            }

            const markerTime = new Date().toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true
            });

            // Build structured recap request
            const systemPrompt = `You are a patient tutor. Explain concepts clearly in short steps, define jargon, 
and match an 8th–10th grade reading level unless technical precision is essential.`;

            const userPrompt = `The student flagged confusion at ${markerTime}. Summarize the recent lecture content.

Transcript excerpt:
${transcriptText.slice(-2500)}

Respond ONLY in JSON matching this schema:
{
  "summary": ["Plain-language recap bullet (3-6 total)"],
  "prerequisites": ["Concepts to review if helpful"],
  "steps": ["Step-by-step explanation of the main idea"],
  "workedExample": {
    "title": "Short title (or null if not applicable)",
    "steps": ["step 1", "step 2"],
    "answer": "final answer or takeaway"
  },
  "selfCheck": [
    { "question": "short question to test understanding", "answer": "short answer" }
  ]
}

Keep answers concise. If workedExample is not applicable, set it to null.`;

            let recapContent: StructuredRecap | null = null;
            let rawFallback = '';

            // Try using the AI lostRecap function
            if (window.ai?.lostRecap) {
                const result = await window.ai.lostRecap({
                    systemPrompt,
                    userPrompt,
                    temperature: 0.25,
                    responseFormat: { type: 'json_object' },
                });

                if (result?.success && result?.result) {
                    try {
                        // Try to parse as JSON
                        const parsed = typeof result.result === 'string'
                            ? JSON.parse(result.result.replace(/```json?|```/g, '').trim())
                            : result.result;
                        recapContent = parsed as StructuredRecap;
                    } catch {
                        rawFallback = result.result;
                    }
                }
            }

            // Fallback: use the query function
            if (!recapContent && !rawFallback) {
                const queryWithContext = `Based on this recent transcript, give me a structured recap:\n\n${transcriptText.slice(-1500)}\n\nProvide: 1) Key points, 2) Step-by-step explanation, 3) Self-check questions`;
                const result = await onQueryAI(queryWithContext);
                if (result.success && result.answer) {
                    rawFallback = result.answer;
                }
            }

            // Add the recap
            if (recapContent || rawFallback) {
                const newRecap: RecapItem = {
                    id: `recap-${Date.now()}`,
                    structured: recapContent || undefined,
                    rawContent: rawFallback || undefined,
                    timestamp: new Date(),
                    markerTime,
                };
                setRecaps(prev => [...prev, newRecap]);
            }
        } catch (error) {
            console.error('Failed to generate recap:', error);
        }

        setIsGeneratingRecap(false);
    };

    const toggleSelfCheck = (recapId: string, questionIndex: number) => {
        const key = `${recapId}-${questionIndex}`;
        setExpandedSelfCheck(prev => ({ ...prev, [key]: !prev[key] }));
    };

    const formatTime = (date: Date) => {
        return date.toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
        });
    };

    if (!isVisible) return null;

    return (
        <div className="flex flex-col h-full">
            {/* Tab Header */}
            <div className="flex items-center border-b border-white/10 shrink-0">
                <button
                    onClick={() => setActiveTab('chat')}
                    className={cn(
                        "flex-1 h-10 flex items-center justify-center gap-2 text-[11px] font-medium transition-all border-b-2",
                        activeTab === 'chat'
                            ? "text-white border-blue-500 bg-blue-500/5"
                            : "text-white/50 border-transparent hover:text-white/70 hover:bg-white/5"
                    )}
                >
                    <MessageSquare className="size-3.5" />
                    <span>Chat</span>
                </button>
                <button
                    onClick={() => setActiveTab('imlost')}
                    className={cn(
                        "flex-1 h-10 flex items-center justify-center gap-2 text-[11px] font-medium transition-all border-b-2",
                        activeTab === 'imlost'
                            ? "text-white border-orange-500 bg-orange-500/5"
                            : "text-white/50 border-transparent hover:text-white/70 hover:bg-white/5"
                    )}
                >
                    <Sparkles className="size-3.5" />
                    <span>I'm Lost</span>
                </button>
            </div>

            {/* Tab Content */}
            {activeTab === 'chat' ? (
                <>
                    {/* Chat Messages */}
                    <ScrollArea className="flex-1">
                        <div className="p-4 space-y-3">
                            {messages.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full min-h-[200px] text-center">
                                    <MessageSquare className="size-8 text-white/20 mb-3" />
                                    <p className="text-white/50 text-[11px]">
                                        Ask questions about the lecture
                                    </p>
                                    <p className="text-white/30 text-[10px] mt-1">
                                        Your conversation history will appear here
                                    </p>
                                </div>
                            ) : (
                                messages.map((message) => (
                                    <div
                                        key={message.id}
                                        className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                                    >
                                        <div
                                            className={cn(
                                                "max-w-[85%] rounded-lg px-3 py-2",
                                                message.type === 'user'
                                                    ? 'bg-blue-500/30 border border-blue-500/40 text-white/90'
                                                    : message.error
                                                        ? 'bg-red-500/10 border border-red-500/20 text-red-400'
                                                        : 'bg-white/5 border border-white/10 text-white/85'
                                            )}
                                        >
                                            <p className="text-[11px] leading-relaxed">{message.content}</p>

                                            {message.snippets && message.snippets.length > 0 && (
                                                <div className="mt-2 space-y-1 border-t border-white/10 pt-2">
                                                    <p className="text-[9px] text-white/50">Relevant segments:</p>
                                                    <ul className="space-y-1">
                                                        {message.snippets.map((snippet, i) => (
                                                            <li
                                                                key={i}
                                                                className="text-[9px] text-white/60 bg-black/20 p-1.5 rounded"
                                                            >
                                                                {snippet}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}

                            {isQuerying && (
                                <div className="flex justify-start">
                                    <div className="bg-white/5 border border-white/10 rounded-lg px-3 py-2">
                                        <div className="flex items-center gap-1">
                                            <div className="size-1.5 bg-white/50 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                            <div className="size-1.5 bg-white/50 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                            <div className="size-1.5 bg-white/50 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </ScrollArea>

                    {/* Chat Input */}
                    <div className="p-3 border-t border-white/10">
                        <AI_Prompt onSubmit={handleAsk} disabled={isQuerying} />
                    </div>
                </>
            ) : (
                <>
                    {/* I'm Lost Content */}
                    <ScrollArea className="flex-1">
                        <div className="p-4 space-y-4">
                            {/* Generate Recap Button */}
                            <button
                                onClick={handleGenerateRecap}
                                disabled={isGeneratingRecap}
                                className={cn(
                                    "w-full p-4 rounded-xl border-2 border-dashed transition-all",
                                    isGeneratingRecap
                                        ? "border-orange-500/30 bg-orange-500/5"
                                        : "border-white/10 hover:border-orange-500/50 hover:bg-orange-500/5"
                                )}
                            >
                                <div className="flex flex-col items-center gap-2">
                                    {isGeneratingRecap ? (
                                        <Loader2 className="size-6 text-orange-400 animate-spin" />
                                    ) : (
                                        <Sparkles className="size-6 text-orange-400" />
                                    )}
                                    <span className="text-[12px] font-medium text-white/80">
                                        {isGeneratingRecap ? 'Generating recap...' : 'Generate Recap'}
                                    </span>
                                    <span className="text-[10px] text-white/40">
                                        Get a structured breakdown of what you missed
                                    </span>
                                </div>
                            </button>

                            {/* Recaps List */}
                            {recaps.length === 0 ? (
                                <div className="flex flex-col items-center justify-center min-h-[150px] text-center">
                                    <p className="text-white/40 text-[11px]">No recaps yet</p>
                                    <p className="text-white/25 text-[10px] mt-1">
                                        Click the button above when you're lost
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {recaps.map((recap, index) => (
                                        <div
                                            key={recap.id}
                                            className={cn(
                                                "rounded-lg border p-4",
                                                index === recaps.length - 1
                                                    ? "border-orange-500/30 bg-orange-500/5"
                                                    : "border-white/10 bg-white/[0.02]"
                                            )}
                                        >
                                            {/* Recap Header */}
                                            <div className="flex items-center justify-between mb-3">
                                                <span className="text-[10px] font-semibold text-white/60 uppercase tracking-wide">
                                                    {recap.markerTime || formatTime(recap.timestamp)}
                                                </span>
                                                <span className="text-[9px] px-2 py-0.5 rounded-full bg-green-500/20 text-green-400">
                                                    Ready
                                                </span>
                                            </div>

                                            {recap.structured ? (
                                                <div className="space-y-4">
                                                    {/* RECAP Section */}
                                                    {recap.structured.summary?.length > 0 && (
                                                        <div>
                                                            <h4 className="text-[10px] font-bold text-blue-400 uppercase tracking-wide mb-2">
                                                                Recap
                                                            </h4>
                                                            <ul className="space-y-1.5">
                                                                {recap.structured.summary.map((point, i) => (
                                                                    <li key={i} className="text-[11px] text-white/80 flex gap-2">
                                                                        <span className="text-white/40">•</span>
                                                                        <span>{point}</span>
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    )}

                                                    {/* STEP-BY-STEP Section */}
                                                    {recap.structured.steps?.length > 0 && (
                                                        <div>
                                                            <h4 className="text-[10px] font-bold text-purple-400 uppercase tracking-wide mb-2">
                                                                Step-by-Step
                                                            </h4>
                                                            <ul className="space-y-1.5">
                                                                {recap.structured.steps.map((step, i) => (
                                                                    <li key={i} className="text-[11px] text-white/80 flex gap-2">
                                                                        <span className="text-white/40">•</span>
                                                                        <span>{step}</span>
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                    )}

                                                    {/* WORKED EXAMPLE Section */}
                                                    {recap.structured.workedExample && (
                                                        <div>
                                                            <h4 className="text-[10px] font-bold text-green-400 uppercase tracking-wide mb-2">
                                                                Worked Example — {recap.structured.workedExample.title || 'Example'}
                                                            </h4>
                                                            {recap.structured.workedExample.steps?.length > 0 && (
                                                                <ul className="space-y-1 mb-2">
                                                                    {recap.structured.workedExample.steps.map((step, i) => (
                                                                        <li key={i} className="text-[11px] text-white/70 flex gap-2">
                                                                            <span className="text-white/40">{i + 1}.</span>
                                                                            <span>{step}</span>
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            )}
                                                            {recap.structured.workedExample.answer && (
                                                                <p className="text-[11px] text-white/80 font-medium">
                                                                    → {recap.structured.workedExample.answer}
                                                                </p>
                                                            )}
                                                        </div>
                                                    )}

                                                    {/* SELF-CHECK Section */}
                                                    {recap.structured.selfCheck?.length > 0 && (
                                                        <div>
                                                            <h4 className="text-[10px] font-bold text-orange-400 uppercase tracking-wide mb-2">
                                                                Self-Check
                                                            </h4>
                                                            <div className="space-y-2">
                                                                {recap.structured.selfCheck.map((item, i) => {
                                                                    const isExpanded = expandedSelfCheck[`${recap.id}-${i}`];
                                                                    return (
                                                                        <div
                                                                            key={i}
                                                                            className="bg-white/5 border border-white/10 rounded-lg p-2 cursor-pointer"
                                                                            onClick={() => toggleSelfCheck(recap.id, i)}
                                                                        >
                                                                            <div className="flex items-start gap-2">
                                                                                {isExpanded ? (
                                                                                    <ChevronDown className="size-3.5 text-white/50 shrink-0 mt-0.5" />
                                                                                ) : (
                                                                                    <ChevronRight className="size-3.5 text-white/50 shrink-0 mt-0.5" />
                                                                                )}
                                                                                <div>
                                                                                    <p className="text-[11px] text-white/80 font-medium">
                                                                                        {i + 1}. {item.question}
                                                                                    </p>
                                                                                    {isExpanded && (
                                                                                        <p className="text-[10px] text-green-400 mt-1.5 pl-2 border-l-2 border-green-500/30">
                                                                                            {item.answer}
                                                                                        </p>
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            ) : (
                                                // Fallback for raw content
                                                <p className="text-[11px] leading-relaxed text-white/80 whitespace-pre-wrap">
                                                    {recap.rawContent}
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </ScrollArea>
                </>
            )}
        </div>
    );
}
