import { useState } from 'react';
import { MessageSquare, MoreVertical, EyeOff } from 'lucide-react';
import { ScrollArea } from './ui/scroll-area';
import AI_Prompt from './kokonutui/ai-prompt';
import { cn } from '@/lib/utils';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from './ui/dropdown-menu';

interface Message {
    id: string;
    type: 'user' | 'ai';
    content: string;
    snippets?: string[];
    error?: boolean;
}

interface TranscriptSegment {
    text: string;
    timestamp?: number;
}

interface ChatPanelProps {
    onQueryAI: (query: string) => Promise<{ success: boolean; answer?: string; snippets?: string; error?: string }>;
    isVisible: boolean;
    onToggle: () => void;
    onHide?: () => void;
    transcriptSegments?: TranscriptSegment[];
}

export function ChatPanel({
    onQueryAI,
    isVisible,
    onHide,
}: ChatPanelProps) {
    const [messages, setMessages] = useState<Message[]>([]);
    const [isQuerying, setIsQuerying] = useState(false);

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

    if (!isVisible) return null;

    return (
        <div className="flex flex-col h-full">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-2 border-b border-white/10 shrink-0 h-10">
                <div className="flex items-center gap-2">
                    <MessageSquare className="size-3.5 text-white/60" />
                    <span className="text-[11px] font-semibold tracking-wider text-white/90 uppercase font-heading">Chat</span>
                </div>

                {/* 3-dot menu */}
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
        </div>
    );
}
