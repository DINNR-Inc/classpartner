import { useState, useEffect, useCallback } from 'react';
import { MessageSquare, Sparkles } from 'lucide-react';
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from '@/components/ui/resizable';
import { HeaderBar } from '@/components/HeaderBar';
import { TranscriptPanel } from '@/components/TranscriptPanel';
import { AIInsights } from '@/components/AIInsights';
import { ChatPanel } from '@/components/ChatPanel';
import { useTranscription } from '@/hooks/useTranscription';
import { useRecording } from '@/hooks/useRecording';
import { useAIAnalysis } from '@/hooks/useAIAnalysis';
import { useTranscriptCleanup } from '@/hooks/useTranscriptCleanup';
import { cn } from '@/lib/utils';

type AudioSource = 'system' | 'microphone';

function App() {
  const [selectedDevice, _setSelectedDevice] = useState<string>("");
  const [isMuted, _setIsMuted] = useState(false);
  const [audioSource, setAudioSource] = useState<AudioSource>('microphone');

  // Panel visibility state (transcript always visible)
  const [visiblePanels, setVisiblePanels] = useState({
    aiInsights: true,
    chat: true,
  });

  const {
    interimText,
    finalSegments,
    connectionStatus,
    error: transcriptionError,
  } = useTranscription();

  const {
    isRecording,
    micGain,
    elapsedTime,
    startRecording,
    stopRecording,
    updateMicGain,
  } = useRecording();

  const {
    latestUpdate,
    isProcessing,
    queryAI,
    queryAIStream,
  } = useAIAnalysis();

  const {
    processSegments,
    cleanupRemainingBlocks,
    getCleanedText,
    isBlockCleaned,
    isProcessing: isCleaningUp,
    reset: resetCleanup,
  } = useTranscriptCleanup();

  // Load initial audio source from settings
  useEffect(() => {
    async function loadAudioMode() {
      if ((window as any).audioMode) {
        try {
          const mode = await (window as any).audioMode.getMode();
          if (mode === 'system' || mode === 'microphone') {
            setAudioSource(mode);
          }
        } catch (error) {
          console.error('[App] Failed to load audio mode:', error);
        }
      }
    }
    loadAudioMode();
  }, []);

  // Handle audio source changes
  const handleAudioSourceChange = async (source: AudioSource) => {
    setAudioSource(source);

    // Persist to settings
    if ((window as any).audioMode) {
      try {
        await (window as any).audioMode.setMode(source);
      } catch (error) {
        console.error('[App] Failed to save audio mode:', error);
      }
    }
  };

  // Sync mute state with mic gain
  useEffect(() => {
    updateMicGain(isMuted ? 0 : 1);
  }, [isMuted, updateMicGain]);

  // Handle "I'm lost" button click
  const handleLostMoment = useCallback(async () => {
    if (!isRecording) {
      console.warn('[App] Cannot trigger lost moment - not recording');
      return;
    }

    if (finalSegments.length === 0) {
      console.warn('[App] No transcript segments to recap');
      return;
    }

    try {
      // Get the last 8 minutes of transcript (roughly 50-150 segments)
      const recentSegments = finalSegments.slice(-150);
      const transcriptText = recentSegments
        .map(seg => seg.text)
        .join(' ')
        .trim();

      if (!transcriptText) {
        console.warn('[App] No transcript text available');
        return;
      }

      // Format as a proper prompt for the AI
      const userPrompt = `I just said "I'm lost" during this lecture. Here's what was just covered in the last few minutes:

${transcriptText}

Please provide a brief, clear recap of the main points that were just discussed. Focus on the key concepts and help me understand what I might have missed. Keep it concise (3-5 sentences).`;

      // Call the AI lostRecap API with properly formatted prompt
      const result = await (window as any).ai?.lostRecap?.({
        userPrompt,
        temperature: 0.3,
      });

      if (result?.success) {
        console.log('[App] Lost moment recap generated:', result.result);
        // TODO: Display the recap in a panel or notification
        alert(`Lost Moment Recap:\n\n${result.result}`);
      } else {
        console.error('[App] Lost moment failed:', result?.error);
        alert(`Failed to generate recap: ${result?.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('[App] Failed to trigger lost moment:', error);
      alert(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }, [isRecording, finalSegments]);

  // Keyboard shortcut for "I'm lost" (Cmd/Ctrl + L)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'l') {
        const target = e.target as HTMLElement;
        const isEditable =
          target?.isContentEditable ||
          target?.tagName?.toLowerCase() === 'input' ||
          target?.tagName?.toLowerCase() === 'textarea' ||
          target?.tagName?.toLowerCase() === 'select';

        if (isEditable) return;

        e.preventDefault();
        handleLostMoment();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleLostMoment]);

  // Process segments for cleanup when they change (triggers cleanup when minute changes)
  useEffect(() => {
    if (isRecording && finalSegments.length > 0) {
      processSegments(finalSegments);
    }
  }, [isRecording, finalSegments, processSegments]);

  const handleRecordToggle = async () => {
    if (isRecording) {
      await stopRecording();
      // Run final cleanup for any remaining blocks
      if (finalSegments.length > 0) {
        cleanupRemainingBlocks(finalSegments);
      }
    } else {
      resetCleanup();
      await startRecording(selectedDevice);
    }
  };

  const togglePanel = useCallback((panelId: keyof typeof visiblePanels) => {
    setVisiblePanels(prev => ({
      ...prev,
      [panelId]: !prev[panelId],
    }));
  }, []);

  const showPanel = useCallback((panelId: keyof typeof visiblePanels) => {
    setVisiblePanels(prev => ({
      ...prev,
      [panelId]: true,
    }));
  }, []);

  // Calculate if chat column should be shown
  const showRightColumn = visiblePanels.chat;

  // Check if any panel is hidden to show the footer bar
  const hasHiddenPanels = !visiblePanels.aiInsights || !visiblePanels.chat;

  return (
    <div className="w-screen h-screen flex flex-col glass-panel overflow-hidden">
      {/* Title Bar - for window controls (traffic lights) */}
      <div
        className="h-7 w-full bg-[#1a1d21] border-b border-white/5 shrink-0"
        style={{ WebkitAppRegion: 'drag' } as any}
      >
        <div className="h-full flex items-center pl-[70px]" />
      </div>

      {/* Header Controls Bar */}
      <HeaderBar
        isRecording={isRecording}
        connectionStatus={connectionStatus}
        micGain={micGain}
        onMicGainChange={updateMicGain}
        audioSource={audioSource}
        onAudioSourceChange={handleAudioSourceChange}
        onRecordToggle={handleRecordToggle}
        elapsedTime={elapsedTime}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-hidden">
          <ResizablePanelGroup direction="horizontal" className="h-full">
            {/* Left Column: Transcript + AI Insights */}
            <ResizablePanel defaultSize={showRightColumn ? 60 : 100} minSize={40}>
              <ResizablePanelGroup direction="vertical" className="h-full">
                {/* Transcript Panel - Always visible */}
                <ResizablePanel defaultSize={visiblePanels.aiInsights ? 65 : 100} minSize={30}>
                  <div className="h-full w-full overflow-hidden">
                    <TranscriptPanel
                      interimText={interimText}
                      finalSegments={finalSegments}
                      isRecording={isRecording}
                      isCleaningUp={isCleaningUp}
                      getCleanedText={getCleanedText}
                      isBlockCleaned={isBlockCleaned}
                    />
                  </div>
                </ResizablePanel>

                {visiblePanels.aiInsights && (
                  <>
                    <ResizableHandle withHandle className="h-1 bg-white/10 hover:bg-white/20" />

                    {/* AI Insights Panel */}
                    <ResizablePanel defaultSize={35} minSize={15}>
                      <AIInsights
                        latestUpdate={latestUpdate}
                        isProcessing={isProcessing}
                        onHide={() => togglePanel('aiInsights')}
                      />
                    </ResizablePanel>
                  </>
                )}
              </ResizablePanelGroup>
            </ResizablePanel>

            {showRightColumn && (
              <>
                <ResizableHandle withHandle className="w-1 bg-white/10 hover:bg-white/20" />

                {/* Right Column: Chat */}
                <ResizablePanel defaultSize={40} minSize={35}>
                  <ChatPanel
                    onQueryAI={queryAI}
                    onQueryAIStream={queryAIStream}
                    isVisible={true}
                    onToggle={() => { }}
                    onHide={() => togglePanel('chat')}
                  />
                </ResizablePanel>
              </>
            )}
          </ResizablePanelGroup>
        </div>

        {/* Footer bar for hidden panel toggles - only shows when panels are hidden */}
        {hasHiddenPanels && (
          <div className="shrink-0 h-12 bg-[#1a1d21] border-t border-white/10 flex items-center justify-between px-4">
            {/* AI Insights toggle - left side */}
            <div>
              {!visiblePanels.aiInsights && (
                <button
                  onClick={() => showPanel('aiInsights')}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-lg",
                    "bg-amber-500/20 border border-amber-500/30",
                    "hover:bg-amber-500/30 transition-colors",
                    "text-amber-400 text-[11px] font-medium"
                  )}
                >
                  <Sparkles className="size-3.5" />
                  <span>Show AI Insights</span>
                </button>
              )}
            </div>

            {/* Chat toggle - right side */}
            <div>
              {!visiblePanels.chat && (
                <button
                  onClick={() => showPanel('chat')}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-lg",
                    "bg-blue-500/20 border border-blue-500/30",
                    "hover:bg-blue-500/30 transition-colors",
                    "text-blue-400 text-[11px] font-medium"
                  )}
                >
                  <MessageSquare className="size-3.5" />
                  <span>Show Chat</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Error Toast */}
      {transcriptionError && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-red-500/90 text-white text-[11px] px-4 py-2 rounded-md shadow-lg animate-fade-in z-50">
          {transcriptionError}
        </div>
      )}
    </div>
  );
}

export default App;
