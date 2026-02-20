import { useState, useEffect, useCallback, useMemo } from 'react';

// Inline SVG component to avoid file path issues in Electron
const WhiteLogo = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 3000 3000" fill="white" xmlns="http://www.w3.org/2000/svg">
    <g transform="matrix(0.970175,0,0,0.970175,9.405057,381.15778)">
      <g transform="matrix(3.293803,0,0,3.460706,-3524.242528,-2837.779173)">
        <path d="M1249.645,1200C1236.478,1200 1223.851,1205.23 1214.541,1214.541C1205.23,1223.851 1200,1236.478 1200,1249.645L1200,1351.424C1200,1378.252 1221.748,1400 1248.576,1400L1248.877,1400C1277.112,1400 1300,1377.112 1300,1348.877L1300,1250.352C1300,1222.543 1277.457,1200 1249.648,1200L1249.645,1200Z"/>
      </g>
      <g transform="matrix(3.293803,0,0,3.460706,-1547.960758,-2837.779173)">
        <path d="M1249.645,1200C1236.478,1200 1223.851,1205.23 1214.541,1214.541C1205.23,1223.851 1200,1236.478 1200,1249.645L1200,1351.424C1200,1378.252 1221.748,1400 1248.576,1400L1248.877,1400C1277.112,1400 1300,1377.112 1300,1348.877L1300,1250.352C1300,1222.543 1277.457,1200 1249.648,1200L1249.645,1200Z"/>
      </g>
      <g transform="matrix(3.293803,0,0,6.921412,-3030.172085,-7336.696905)">
        <path d="M1249.645,1200C1222.227,1200 1200,1211.113 1200,1224.822L1200,1375.712C1200,1389.126 1221.748,1400 1248.576,1400L1248.877,1400C1277.112,1400 1300,1388.556 1300,1374.439L1300,1225.176C1300,1211.272 1277.457,1200 1249.648,1200L1249.645,1200Z"/>
      </g>
      <g transform="matrix(3.293803,0,0,3.460706,-3687.3627,-2747.800818)">
        <g transform="matrix(1,0,0,2,500,-1326)">
          <path d="M1249.645,1200C1222.227,1200 1200,1211.113 1200,1224.822L1200,1375.712C1200,1389.126 1221.748,1400 1248.576,1400L1248.877,1400C1277.112,1400 1300,1388.556 1300,1374.439L1300,1225.176C1300,1211.272 1277.457,1200 1249.648,1200L1249.645,1200Z"/>
        </g>
        <path d="M1800,1164C1813.935,1076.26 1988.777,1023.124 2039.523,984C2067.955,962.08 2057.542,925.038 2012.48,901.225C1938.474,862.119 1848.477,809.426 1787.483,774C1687.412,715.876 1588.461,664.136 1549.523,685.317C1370.597,782.649 1128.551,924.773 1119,945C1103.714,977.373 1163.447,996.114 1195.232,1019.71C1240.43,1053.265 1278.19,1065.231 1320.659,1038.905C1386.926,997.827 1500.584,908.154 1581.725,890.566C1652.738,875.172 1706.596,938.214 1700,1000L1700,1137"/>
      </g>
      <g transform="matrix(3.293803,0,0,10.382118,-2536.101643,-11835.614637)">
        <path d="M1249.645,1200C1222.227,1200 1200,1207.409 1200,1216.548L1200,1383.808C1200,1392.751 1221.748,1400 1248.576,1400L1248.877,1400C1277.112,1400 1300,1392.371 1300,1382.959L1300,1216.784C1300,1207.514 1277.457,1200 1249.648,1200L1249.645,1200Z"/>
      </g>
    </g>
  </svg>
);
import { MessageSquare, MoreVertical, EyeOff, Copy, Check, Loader2, ChevronDown, Globe, Send, HelpCircle } from 'lucide-react';
import { SlashCommandMenu, SlashCommand } from './ui/slash-command-menu';
import { LostRecapDisplay, parseLostRecapResponse, LostRecapData } from './ui/lost-recap-display';
import { ChatContainerRoot, ChatContainerContent, ChatContainerScrollAnchor } from './ui/chat-container';
import { cn } from '@/lib/utils';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from './ui/dropdown-menu';
import {
    Message,
    MessageContent,
    MessageActions,
    MessageAction,
} from './ui/message';
import { Button } from './ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from './ui/collapsible';
import {
    PromptInput,
    PromptInputTextarea,
    PromptInputActions,
    PromptInputAction,
} from './ui/prompt-input';

interface ChatMessage {
    id: string;
    type: 'user' | 'ai';
    content: string;
    snippets?: string[];
    error?: boolean;
    useExtra?: boolean;
    lostRecapData?: LostRecapData; // Structured data for I'm Lost responses
}

interface TranscriptSegment {
    text: string;
    timestamp?: number;
}

interface ChatPanelProps {
    onQueryAI: (query: string, useExtra?: boolean) => Promise<{ success: boolean; answer?: string; snippets?: string; error?: string }>;
    isVisible: boolean;
    onToggle: () => void;
    onHide?: () => void;
    transcriptSegments?: TranscriptSegment[];
}

interface StreamCallbacks {
    onStart?: (metadata: { snippets?: string; useExtra?: boolean }) => void;
    onChunk?: (chunk: string, fullText: string) => void;
    onDone?: (result: { answer: string; snippets?: string }) => void;
    onError?: (error: string) => void;
}

export function ChatPanel({
    onQueryAI,
    onQueryAIStream,
    isVisible,
    onHide,
}: ChatPanelProps & { onQueryAIStream?: (query: string, useExtra: boolean, callbacks: StreamCallbacks) => Promise<{ success: boolean; error?: string }> }) {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [isQuerying, setIsQuerying] = useState(false);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [inputValue, setInputValue] = useState('');
    const [extraEnabled, setExtraEnabled] = useState(false);
    const [streamingMessage, setStreamingMessage] = useState<string>('');
    const [, setStreamingId] = useState<string | null>(null);

    // Slash command state
    const [showSlashMenu, setShowSlashMenu] = useState(false);
    const [slashFilterText, setSlashFilterText] = useState('');
    const [activeCommand, setActiveCommand] = useState<SlashCommand | null>(null);
    const [isLostRecapLoading, setIsLostRecapLoading] = useState(false);

    // Define available slash commands
    const slashCommands = useMemo<SlashCommand[]>(() => [
        {
            id: 'imlost',
            label: "I'm Lost",
            description: "Get a quick recap of what you missed",
            icon: <HelpCircle className="size-3.5" />,
            prefix: "/imlost ",
        },
    ], []);

    const [currentStep, setCurrentStep] = useState(0);

    // Reset and animate steps when querying starts
    useEffect(() => {
        if ((isQuerying && !streamingMessage) || isLostRecapLoading) {
            setCurrentStep(0);
            const times = [800, 1600]; // Delays for subsequent steps

            const t1 = setTimeout(() => setCurrentStep(prev => Math.max(prev, 1)), times[0]);
            const t2 = setTimeout(() => setCurrentStep(prev => Math.max(prev, 2)), times[1]);

            return () => {
                clearTimeout(t1);
                clearTimeout(t2);
            };
        }
    }, [isQuerying, streamingMessage, isLostRecapLoading]);

    const handleSubmit = async () => {
        if (!inputValue.trim() || isQuerying) return;

        const userMessage: ChatMessage = {
            id: `user-${Date.now()}`,
            type: 'user',
            content: inputValue.trim(),
            useExtra: extraEnabled,
        };

        setMessages(prev => [...prev, userMessage]);
        setInputValue('');
        setIsQuerying(true);
        setCurrentStep(0);

        // Use streaming if available
        if (onQueryAIStream) {
            const aiMessageId = `ai-${Date.now()}`;
            setStreamingId(aiMessageId);
            setStreamingMessage('');

            await onQueryAIStream(userMessage.content, extraEnabled, {
                onStart: (_metadata) => {
                    // Could show snippets preview here if needed
                },
                onChunk: (_chunk, fullText) => {
                    setStreamingMessage(fullText);
                },
                onDone: (result) => {
                    const aiMessage: ChatMessage = {
                        id: aiMessageId,
                        type: 'ai',
                        content: result.answer || '',
                        snippets: result.snippets ? result.snippets.split('\n').filter(Boolean) : undefined,
                        error: false,
                        useExtra: extraEnabled, // Track if external knowledge was used
                    };
                    setMessages(prev => [...prev, aiMessage]);
                    setStreamingMessage('');
                    setStreamingId(null);
                    setIsQuerying(false);
                },
                onError: (error) => {
                    const aiMessage: ChatMessage = {
                        id: aiMessageId,
                        type: 'ai',
                        content: error || 'An error occurred',
                        error: true,
                    };
                    setMessages(prev => [...prev, aiMessage]);
                    setStreamingMessage('');
                    setStreamingId(null);
                    setIsQuerying(false);
                },
            });
        } else {
            // Fallback to non-streaming
            const result = await onQueryAI(userMessage.content, extraEnabled);

            const aiMessage: ChatMessage = {
                id: `ai-${Date.now()}`,
                type: 'ai',
                content: result.success ? result.answer || '' : result.error || 'An error occurred',
                snippets: result.success && result.snippets ? result.snippets.split('\n').filter(Boolean) : undefined,
                error: !result.success,
                useExtra: extraEnabled, // Track if external knowledge was used
            };

            setMessages(prev => [...prev, aiMessage]);
            setIsQuerying(false);
        }
    };

    const handleCopy = async (content: string, id: string) => {
        await navigator.clipboard.writeText(content);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    // Handle input changes and detect slash commands
    const handleInputChange = useCallback((value: string) => {
        setInputValue(value);

        // Check if we're starting a slash command
        if (value === '/') {
            setShowSlashMenu(true);
            setSlashFilterText('/');
            return;
        }

        // If already in slash mode, update filter
        if (value.startsWith('/') && !activeCommand) {
            setShowSlashMenu(true);
            setSlashFilterText(value);
        } else if (!value.startsWith('/') && !activeCommand) {
            setShowSlashMenu(false);
            setSlashFilterText('');
        }
    }, [activeCommand]);

    // Handle slash command selection
    const handleSlashCommandSelect = useCallback((command: SlashCommand) => {
        setActiveCommand(command);
        setShowSlashMenu(false);
        setSlashFilterText('');
        // Set the input to the command prefix (user can add instructions after)
        setInputValue(command.prefix || `/${command.id} `);
    }, []);

    // Handle "I'm Lost" command submission
    const handleLostRecapSubmit = useCallback(async (instructions: string) => {
        if (isQuerying || isLostRecapLoading) return;

        setIsLostRecapLoading(true);
        setCurrentStep(0);

        // Add user message showing the command with a nicer format
        const userMessage: ChatMessage = {
            id: `user-${Date.now()}`,
            type: 'user',
            content: instructions
                ? `🔍 I'm Lost: ${instructions}`
                : `🔍 I'm Lost - Give me a recap`,
        };
        setMessages(prev => [...prev, userMessage]);
        setInputValue('');
        setActiveCommand(null);

        try {
            // Call the lost recap API
            const result = await window.ai.lostRecap({
                userPrompt: instructions || '',
            });

            if (result.success && result.result) {
                // Parse the structured JSON response
                const parsedData = parseLostRecapResponse(result.result);

                const aiMessage: ChatMessage = {
                    id: `ai-${Date.now()}`,
                    type: 'ai',
                    content: result.result, // Keep raw content for fallback
                    lostRecapData: parsedData || undefined,
                    error: false,
                };
                setMessages(prev => [...prev, aiMessage]);
            } else {
                const aiMessage: ChatMessage = {
                    id: `ai-${Date.now()}`,
                    type: 'ai',
                    content: result.error || 'Failed to generate recap.',
                    error: true,
                };
                setMessages(prev => [...prev, aiMessage]);
            }
        } catch (error) {
            const aiMessage: ChatMessage = {
                id: `ai-${Date.now()}`,
                type: 'ai',
                content: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
                error: true,
            };
            setMessages(prev => [...prev, aiMessage]);
        } finally {
            setIsLostRecapLoading(false);
        }
    }, [isQuerying, isLostRecapLoading]);

    // Modified submit handler to account for active commands
    const handleCommandAwareSubmit = useCallback(async () => {
        if (!inputValue.trim()) return;

        // Check if we have an active "I'm Lost" command
        if (activeCommand?.id === 'imlost') {
            // Extract instructions after the command prefix
            const instructions = inputValue.replace(/^\/imlost\s*/i, '').trim();
            await handleLostRecapSubmit(instructions);
            return;
        }

        // Otherwise use normal submit
        await handleSubmit();
    }, [inputValue, activeCommand, handleLostRecapSubmit, handleSubmit]);

    // Close slash menu and reset command state
    const handleSlashMenuClose = useCallback(() => {
        setShowSlashMenu(false);
        setSlashFilterText('');
    }, []);

    if (!isVisible) return null;

    return (
        <div className="flex flex-col h-full w-full min-w-0 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-2 border-b border-white/10 shrink-0 h-10">
                <div className="flex items-center gap-2">
                    <MessageSquare className="size-4 text-white/60" />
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
            <ChatContainerRoot className="flex-1 min-w-0">
                <ChatContainerContent className="p-4 space-y-4 w-full min-w-0">
                    {messages.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full min-h-[200px] text-center">
                            <div className="size-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-3">
                                <MessageSquare className="size-5 text-white/30" />
                            </div>
                            <p className="text-white/50 text-[11px] font-medium">
                                Ask questions about the lecture
                            </p>
                            <p className="text-white/30 text-[10px] mt-1">
                                Enable "Extra" to use external knowledge
                            </p>
                        </div>
                    ) : (
                        messages.map((msg) => (
                            <Message
                                key={msg.id}
                                className={cn(
                                    "w-full overflow-hidden",
                                    msg.type === 'user' && 'flex-row-reverse'
                                )}
                            >
                                {/* Avatar - Only for AI */}
                                {msg.type === 'ai' && (
                                    <div className="size-6 shrink-0 flex items-center justify-center">
                                        <WhiteLogo className="size-5 opacity-90" />
                                    </div>
                                )}

                                {/* Message Content */}
                                <div className={cn(
                                    "flex-1 min-w-0 space-y-1.5",
                                    msg.type === 'user' && "text-right"
                                )}>


                                    {/* AI response header with Extra badge */}
                                    {msg.type === 'ai' && !msg.error && msg.useExtra && (
                                        <div className="flex items-center gap-1.5 mb-1">
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[8px] font-medium text-emerald-400 bg-emerald-500/15 border border-emerald-500/25 rounded-full">
                                                <Globe className="size-2.5" />
                                                Used external knowledge
                                            </span>
                                        </div>
                                    )}

                                    {/* I'm Lost badge for recap messages */}
                                    {msg.type === 'ai' && !msg.error && msg.lostRecapData && (
                                        <div className="flex items-center gap-1.5 mb-1">
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[8px] font-medium text-amber-400 bg-amber-500/15 border border-amber-500/25 rounded-full">
                                                <HelpCircle className="size-2.5" />
                                                I'm Lost Recap
                                            </span>
                                        </div>
                                    )}

                                    {/* Render structured I'm Lost recap if available */}
                                    {msg.type === 'ai' && !msg.error && msg.lostRecapData ? (
                                        <div className="block w-full bg-white/[0.03] text-white/90 border border-white/[0.08] rounded-xl px-4 py-3">
                                            <LostRecapDisplay data={msg.lostRecapData} />
                                        </div>
                                    ) : (
                                        <MessageContent
                                            markdown={msg.type === 'ai' && !msg.error}
                                            className={cn(
                                                "text-[11px] leading-relaxed break-words relative",
                                                msg.type === 'user'
                                                    ? 'inline-block max-w-[85%] bg-blue-500/25 text-white/90 border border-blue-500/35 rounded-xl px-3 py-2'
                                                    : msg.error
                                                        ? 'block w-full bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg px-3 py-2'
                                                        : 'block w-full bg-white/[0.03] text-white/90 border border-white/[0.08] rounded-xl px-4 py-3',
                                                msg.type === 'ai' && !msg.error && "ai-markdown-content [&_pre]:overflow-x-auto [&_pre]:max-w-full [&_pre]:-mx-4 [&_pre]:px-4 [&_code]:text-[10px] [&_p]:break-words"
                                            )}
                                        >
                                            {msg.content}
                                        </MessageContent>
                                    )}
                                    {/* Extra badge for user messages - rendered outside MessageContent to avoid stringify issues */}
                                    {msg.type === 'user' && msg.useExtra && (
                                        <div className="flex items-center justify-end gap-1 mt-1.5">
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[8px] font-medium text-emerald-300 bg-emerald-500/20 border border-emerald-500/20 rounded-full">
                                                <Globe className="size-2" />
                                                Extra: On
                                            </span>
                                        </div>
                                    )}

                                    {/* Copy action for AI messages */}
                                    {msg.type === 'ai' && !msg.error && (
                                        <MessageActions className="mt-1">
                                            <MessageAction tooltip={copiedId === msg.id ? "Copied!" : "Copy"}>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    className="size-5 text-white/30 hover:text-white/60"
                                                    onClick={() => handleCopy(msg.content, msg.id)}
                                                >
                                                    {copiedId === msg.id ? (
                                                        <Check className="size-3" />
                                                    ) : (
                                                        <Copy className="size-3" />
                                                    )}
                                                </Button>
                                            </MessageAction>
                                        </MessageActions>
                                    )}

                                    {/* Relevant snippets - Collapsible */}
                                    {msg.snippets && msg.snippets.length > 0 && (
                                        <Collapsible className="mt-2">
                                            <CollapsibleTrigger className="flex items-center gap-1.5 text-[9px] text-white/40 hover:text-white/60 transition-colors group">
                                                <ChevronDown className="size-3 transition-transform group-data-[state=open]:rotate-180" />
                                                <span>Sources ({msg.snippets.length})</span>
                                            </CollapsibleTrigger>
                                            <CollapsibleContent className="mt-2 space-y-1.5">
                                                {msg.snippets.map((snippet, i) => {
                                                    // Clean up snippet: remove [Adjacent], [Recent], timestamps
                                                    const cleanedSnippet = snippet
                                                        .replace(/\[(Adjacent|Recent)\]\s*/gi, '')
                                                        .replace(/\[\d+:\d+-\d+:\d+\]\s*/g, '')
                                                        .replace(/\[\d+:\d+\]\s*/g, '')
                                                        .trim();

                                                    return (
                                                        <div
                                                            key={i}
                                                            className="text-[10px] text-white/55 bg-white/5 p-2 rounded-md 
                                                                     hover:bg-white/8 transition-colors"
                                                        >
                                                            {cleanedSnippet}
                                                        </div>
                                                    );
                                                })}
                                            </CollapsibleContent>
                                        </Collapsible>
                                    )}
                                </div>
                            </Message>
                        ))
                    )}

                    {/* Loading indicator / Streaming message */}
                    {(isQuerying || isLostRecapLoading) && (
                        <Message>
                            <div className="size-6 shrink-0 flex items-center justify-center">
                                <WhiteLogo className="size-5 opacity-90" />
                            </div>
                            {streamingMessage ? (
                                <div className="flex-1 min-w-0 space-y-1.5">
                                    {/* Show Extra badge if streaming with external knowledge */}
                                    {extraEnabled && (
                                        <div className="flex items-center gap-1.5 mb-1">
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[8px] font-medium text-emerald-400 bg-emerald-500/15 border border-emerald-500/25 rounded-full">
                                                <Globe className="size-2.5" />
                                                Using external knowledge
                                            </span>
                                        </div>
                                    )}
                                    <MessageContent
                                        markdown={true}
                                        className="text-[11px] leading-relaxed break-words block w-full bg-white/[0.03] text-white/90 border border-white/[0.08] rounded-xl px-4 py-3 ai-markdown-content [&_pre]:overflow-x-auto [&_pre]:max-w-full [&_pre]:-mx-4 [&_pre]:px-4 [&_code]:text-[10px] [&_p]:break-words"
                                    >
                                        {streamingMessage}
                                    </MessageContent>
                                    <div className="flex items-center gap-1.5 mt-1.5">
                                        <span className="inline-block size-1.5 bg-blue-400 rounded-full animate-pulse" />
                                        <span className="inline-block size-1.5 bg-blue-400/70 rounded-full animate-pulse" style={{ animationDelay: '150ms' }} />
                                        <span className="inline-block size-1.5 bg-blue-400/40 rounded-full animate-pulse" style={{ animationDelay: '300ms' }} />
                                        <span className="text-[9px] text-white/40 ml-1">Generating...</span>
                                    </div>
                                </div>
                            ) : (
                                <div className="w-full bg-white/[0.03] border border-white/[0.08] rounded-xl overflow-hidden p-2.5">
                                    <div className="flex items-center gap-2 text-white/70 mb-2">
                                        <Loader2 className="size-3 text-amber-400 animate-spin" />
                                        <span className="text-[11px] font-medium">
                                            {isLostRecapLoading ? "Generating Recap..." : "Thinking Process..."}
                                        </span>
                                    </div>

                                    <div className="space-y-1.5 pl-5 border-l border-white/10 ml-1.5">
                                        <div className={cn(
                                            "text-[10px] text-white/50 transition-all duration-300",
                                            currentStep >= 0 ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-2"
                                        )}>
                                            {isLostRecapLoading ? "Gathering lecture transcript" : "Analyzing query context"}
                                        </div>
                                        {currentStep >= 1 && (
                                            <div className="text-[10px] text-white/50 animate-in fade-in slide-in-from-left-2 duration-300">
                                                {isLostRecapLoading ? "Analyzing lecture content" : "Retrieving transcript data"}
                                            </div>
                                        )}
                                        {currentStep >= 2 && (
                                            <div className={cn(
                                                "text-[10px] animate-in fade-in slide-in-from-left-2 duration-300",
                                                isLostRecapLoading ? "text-amber-400/50" : "text-emerald-400/50"
                                            )}>
                                                {isLostRecapLoading ? "Generating recap summary" : (extraEnabled ? "Searching external knowledge base" : null)}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </Message>
                    )}
                    <ChatContainerScrollAnchor />
                </ChatContainerContent>
            </ChatContainerRoot>

            {/* Chat Input with PromptInput component */}
            <div className="p-3 border-t border-white/10 relative">
                {/* Slash Command Menu */}
                <SlashCommandMenu
                    isOpen={showSlashMenu}
                    onClose={handleSlashMenuClose}
                    onSelect={handleSlashCommandSelect}
                    filterText={slashFilterText}
                    commands={slashCommands}
                />

                {/* Active command indicator */}
                {activeCommand && (
                    <div className="flex items-center gap-2 mb-2">
                        <span className="inline-flex items-center gap-1.5 px-2 py-1 text-[10px] font-medium text-amber-400 bg-amber-500/15 border border-amber-500/25 rounded-full">
                            {activeCommand.icon}
                            {activeCommand.label}
                            <button
                                onClick={() => {
                                    setActiveCommand(null);
                                    setInputValue('');
                                }}
                                className="ml-1 hover:text-amber-300 transition-colors"
                            >
                                ×
                            </button>
                        </span>
                        <span className="text-[9px] text-white/40">
                            Add instructions and press Enter
                        </span>
                    </div>
                )}

                <PromptInput
                    value={inputValue}
                    onValueChange={handleInputChange}
                    onSubmit={handleCommandAwareSubmit}
                    isLoading={isQuerying || isLostRecapLoading}
                    className="bg-white/5 border-white/10"
                >
                    <PromptInputTextarea
                        placeholder={activeCommand ? `Add instructions for "${activeCommand.label}"...` : "Ask about the lecture... (Type / for commands)"}
                        className="text-[11px] text-white placeholder:text-white/40 min-h-[36px]"
                    />
                    <PromptInputActions className="justify-between px-2 pb-2">
                        {/* Extra toggle */}
                        <PromptInputAction tooltip={extraEnabled ? "Using external knowledge" : "Transcript only"}>
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className={cn(
                                    "h-7 px-3 text-[10px] gap-1.5 transition-colors rounded-full",
                                    extraEnabled
                                        ? "text-emerald-400 bg-emerald-500/15 hover:bg-emerald-500/25"
                                        : "text-white/40 hover:text-white/60 hover:bg-white/10"
                                )}
                                onClick={() => setExtraEnabled(!extraEnabled)}
                            >
                                <Globe className="size-3" />
                                Extra
                            </Button>
                        </PromptInputAction>

                        {/* Send button */}
                        <PromptInputAction tooltip="Send message">
                            <Button
                                type="button"
                                size="icon"
                                className="size-7 bg-white/10 hover:bg-white/20 text-white/80 hover:text-white"
                                onClick={handleCommandAwareSubmit}
                                disabled={!inputValue.trim() || isQuerying || isLostRecapLoading}
                            >
                                {(isQuerying || isLostRecapLoading) ? (
                                    <Loader2 className="size-3 animate-spin" />
                                ) : (
                                    <Send className="size-3" />
                                )}
                            </Button>
                        </PromptInputAction>
                    </PromptInputActions>
                </PromptInput>
            </div>
        </div>
    );
}
