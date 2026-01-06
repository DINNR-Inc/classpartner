import { useState, useEffect, useCallback, useRef } from 'react';
import type { AIUpdate } from '../types/electron';

interface StreamCallbacks {
  onStart?: (metadata: { snippets?: string; useExtra?: boolean }) => void;
  onChunk?: (chunk: string, fullText: string) => void;
  onDone?: (result: { answer: string; snippets?: string }) => void;
  onError?: (error: string) => void;
}

export function useAIAnalysis() {
  const [latestUpdate, setLatestUpdate] = useState<AIUpdate | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const streamCleanupRef = useRef<(() => void)[]>([]);

  useEffect(() => {
    if (!window.ai) return;

    // Listen for AI updates
    window.ai.onUpdate((payload: AIUpdate) => {
      if (payload.summary) {
        setLatestUpdate(payload);
      }
      setIsProcessing(false);
    });

    // Listen for AI errors
    window.ai.onError((errorData: any) => {
      const errorMsg = errorData.message || JSON.stringify(errorData);
      setError(errorMsg);
      setIsProcessing(false);
    });

    // Listen for AI log events (for processing status)
    window.ai.onLog((logData: any) => {
      // Optional: track processing state
      if (logData.message?.includes('Processing')) {
        setIsProcessing(true);
      }
    });

    // Cleanup stream listeners on unmount
    return () => {
      streamCleanupRef.current.forEach(cleanup => cleanup());
    };
  }, []);

  const queryAI = useCallback(async (query: string, useExtra?: boolean): Promise<{ success: boolean; answer?: string; snippets?: string; error?: string }> => {
    if (!window.api) {
      return { success: false, error: 'AI API not available' };
    }

    try {
      setIsProcessing(true);
      const result = await window.api.invoke('ai:query', {
        query,
        opts: {
          k: 6,
          useExtra: useExtra ?? false,
        }
      });
      setIsProcessing(false);
      return result;
    } catch (error: any) {
      setIsProcessing(false);
      const errorMsg = error?.message || String(error);
      setError(errorMsg);
      return { success: false, error: errorMsg };
    }
  }, []);

  // Streaming query with real-time updates
  const queryAIStream = useCallback(async (
    query: string,
    useExtra: boolean = false,
    callbacks: StreamCallbacks = {}
  ): Promise<{ success: boolean; error?: string }> => {
    if (!window.ai?.askStream) {
      // Fallback to non-streaming
      const result = await queryAI(query, useExtra);
      callbacks.onDone?.({ answer: result.answer || '', snippets: result.snippets });
      return result;
    }

    const requestId = `stream_${Date.now()}_${Math.random().toString(36).slice(2)}`;

    try {
      setIsProcessing(true);

      // Set up stream event listeners
      const cleanups: (() => void)[] = [];

      cleanups.push(window.ai.onStreamStart((data: any) => {
        if (data.requestId !== requestId) return;
        callbacks.onStart?.({ snippets: data.snippets, useExtra: data.useExtra });
      }));

      cleanups.push(window.ai.onStreamChunk((data: any) => {
        if (data.requestId !== requestId) return;
        callbacks.onChunk?.(data.chunk, data.fullText);
      }));

      cleanups.push(window.ai.onStreamDone((data: any) => {
        if (data.requestId !== requestId) return;
        setIsProcessing(false);
        callbacks.onDone?.({ answer: data.answer, snippets: data.snippets });
        cleanups.forEach(c => c());
      }));

      cleanups.push(window.ai.onStreamError((data: any) => {
        if (data.requestId !== requestId) return;
        setIsProcessing(false);
        callbacks.onError?.(data.error);
        cleanups.forEach(c => c());
      }));

      streamCleanupRef.current = cleanups;

      // Start the streaming request
      await window.ai.askStream(query, { k: 6, useExtra }, requestId);

      return { success: true };
    } catch (error: any) {
      setIsProcessing(false);
      const errorMsg = error?.message || String(error);
      setError(errorMsg);
      callbacks.onError?.(errorMsg);
      return { success: false, error: errorMsg };
    }
  }, [queryAI]);

  return {
    latestUpdate,
    isProcessing,
    error,
    queryAI,
    queryAIStream,
  };
}

