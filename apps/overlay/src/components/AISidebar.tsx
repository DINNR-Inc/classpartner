import { useState } from 'react';
import { ChevronRight, ChevronDown, Send, Loader2, Copy, Check, User } from 'lucide-react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { ScrollArea } from './ui/scroll-area';
import { Markdown } from './ui/markdown';
import {
  Message,
  MessageContent,
  MessageActions,
  MessageAction
} from './ui/message';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from './ui/collapsible';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  snippets?: string[];
}

interface AISidebarProps {
  summary: string;
  isProcessing: boolean;
  onQueryAI: (query: string) => Promise<{ success: boolean; answer?: string; snippets?: string; error?: string }>;
  isVisible: boolean;
  onToggle: () => void;
}

export function AISidebar({
  summary,
  isProcessing,
  onQueryAI,
  isVisible,
  onToggle,
}: AISidebarProps) {
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isQuerying, setIsQuerying] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleAsk = async () => {
    if (!query.trim() || isQuerying) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: query.trim(),
    };

    setMessages(prev => [...prev, userMessage]);
    setQuery('');
    setIsQuerying(true);

    const result = await onQueryAI(userMessage.content);

    if (result.success && result.answer) {
      const aiMessage: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: result.answer,
        snippets: result.snippets ? result.snippets.split('\n').filter(Boolean) : [],
      };
      setMessages(prev => [...prev, aiMessage]);
    } else {
      const errorMessage: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: `❌ ${result.error || 'Something went wrong. Please try again.'}`,
      };
      setMessages(prev => [...prev, errorMessage]);
    }

    setIsQuerying(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleAsk();
    }
  };

  const handleCopy = async (content: string, id: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (!isVisible) {
    return (
      <Button
        size="icon"
        variant="ghost"
        className="absolute top-1/2 right-0 -translate-y-1/2 size-6 rounded-l-md rounded-r-none
                 bg-white/10 hover:bg-white/20 border border-r-0 border-white/20"
        onClick={onToggle}
      >
        <ChevronRight className="size-4" />
      </Button>
    );
  }

  return (
    <div className="flex flex-col h-full glass-panel animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <div className="size-5 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center">
            <span className="text-[7px] font-bold text-white">AI</span>
          </div>
          <span className="text-[11px] font-semibold text-white/90">Class Partner</span>
          {isProcessing && (
            <Loader2 className="size-3 text-amber-400 animate-spin" />
          )}
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="size-5"
          onClick={onToggle}
        >
          <ChevronRight className="size-3 rotate-180" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-3 space-y-4">
          {/* Summary Section */}
          <div className="space-y-2">
            <h4 className="text-[10px] font-semibold text-white/60 uppercase tracking-wide">
              Live Summary
            </h4>
            <div className="bg-black/20 p-3 rounded-lg border-l-2 border-blue-500/50">
              {summary ? (
                <Markdown className="ai-markdown-content text-[11px]">
                  {summary}
                </Markdown>
              ) : (
                <span className="italic text-white/50 text-[10px]">Waiting for conversation...</span>
              )}
            </div>
          </div>

          {/* Chat Messages */}
          {messages.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-[10px] font-semibold text-white/60 uppercase tracking-wide">
                Conversation
              </h4>

              {messages.map((msg) => (
                <Message
                  key={msg.id}
                  className={msg.role === 'user' ? 'flex-row-reverse' : ''}
                >
                  {msg.role === 'assistant' ? (
                    <div className="size-6 shrink-0 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center">
                      <span className="text-[8px] font-bold text-white">AI</span>
                    </div>
                  ) : (
                    <div className="size-6 shrink-0 rounded-full bg-white/20 flex items-center justify-center">
                      <User className="size-3 text-white/70" />
                    </div>
                  )}

                  <div className={`flex-1 space-y-2 ${msg.role === 'user' ? 'text-right' : ''}`}>
                    <MessageContent
                      markdown={msg.role === 'assistant'}
                      className={`
                        text-[11px] inline-block max-w-full
                        ${msg.role === 'user'
                          ? 'bg-blue-500/20 text-white/90 border border-blue-500/30'
                          : 'bg-white/5 text-white/88 border border-white/10'
                        }
                        ai-markdown-content
                      `}
                    >
                      {msg.content}
                    </MessageContent>

                    {/* Message Actions for AI responses */}
                    {msg.role === 'assistant' && !msg.content.startsWith('❌') && (
                      <MessageActions className="mt-1">
                        <MessageAction tooltip={copiedId === msg.id ? "Copied!" : "Copy response"}>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-5 text-white/40 hover:text-white/70"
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
              ))}

              {/* Loading indicator */}
              {isQuerying && (
                <Message>
                  <div className="size-6 shrink-0 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center">
                    <span className="text-[8px] font-bold text-white">AI</span>
                  </div>
                  <div className="flex items-center gap-2 py-2">
                    <Loader2 className="size-3 text-blue-400 animate-spin" />
                    <span className="text-[10px] text-white/50">Thinking...</span>
                  </div>
                </Message>
              )}
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Input Section - Fixed at bottom */}
      <div className="p-3 border-t border-white/10">
        <div className="flex gap-2">
          <Input
            type="text"
            placeholder="Ask about the lecture..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            className="text-[11px] h-8 bg-black/25 border-white/15 text-white placeholder:text-white/40 
                     focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/25"
            disabled={isQuerying}
          />
          <Button
            size="icon"
            className="size-8 shrink-0 bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600"
            onClick={handleAsk}
            disabled={!query.trim() || isQuerying}
          >
            {isQuerying ? (
              <Loader2 className="size-3 animate-spin" />
            ) : (
              <Send className="size-3" />
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
