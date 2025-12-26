import { useState, useEffect } from 'react';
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


function App() {
  const [selectedDevice, setSelectedDevice] = useState<string>("");
  const [isMuted, setIsMuted] = useState(false);

  const {
    interimText,
    finalSegments,
    connectionStatus,
    connectionQuality,
    error: transcriptionError,
  } = useTranscription();

  const {
    isRecording,
    micGain,
    sampleRateWarning,
    startRecording,
    stopRecording,
    updateMicGain,
  } = useRecording();

  const {
    summary,
    isProcessing,
    queryAI,
  } = useAIAnalysis();

  // Sync mute state with mic gain
  useEffect(() => {
    updateMicGain(isMuted ? 0 : 1);
  }, [isMuted, updateMicGain]);

  const handleRecordToggle = async () => {
    if (isRecording) {
      await stopRecording();
    } else {
      // Don't clear transcript - preserve previous session for context
      await startRecording(selectedDevice);
    }
  };

  // Main layout - always visible
  return (
    <div className="w-screen h-screen flex flex-col glass-panel overflow-hidden">
      {/* Header */}
      <HeaderBar
        isRecording={isRecording}
        connectionStatus={connectionStatus}
        connectionQuality={connectionQuality}
        micGain={micGain}
        onMicGainChange={updateMicGain}
        selectedDevice={selectedDevice}
        onDeviceChange={setSelectedDevice}
        isMuted={isMuted}
        onMutedChange={setIsMuted}
        onRecordToggle={handleRecordToggle}
        sampleRateWarning={sampleRateWarning}
      />

      {/* Main Content */}
      <div className="flex-1 flex relative overflow-hidden">
        <ResizablePanelGroup direction="horizontal" className="flex-1">
          {/* Left Column: Transcript + AI Insights */}
          <ResizablePanel defaultSize={60} minSize={40}>
            <ResizablePanelGroup direction="vertical" className="h-full">
              {/* Transcript Panel (Top) */}
              <ResizablePanel defaultSize={65} minSize={30}>
                <TranscriptPanel
                  interimText={interimText}
                  finalSegments={finalSegments}
                  isRecording={isRecording}
                />
              </ResizablePanel>

              <ResizableHandle withHandle className="h-1 bg-white/10 hover:bg-white/20" />

              {/* AI Insights Panel (Bottom) */}
              <ResizablePanel defaultSize={35} minSize={15}>
                <AIInsights
                  summary={summary}
                  isProcessing={isProcessing}
                />
              </ResizablePanel>
            </ResizablePanelGroup>
          </ResizablePanel>

          <ResizableHandle withHandle className="w-1 bg-white/10 hover:bg-white/20" />

          {/* Right Column: Chat (Full Height) */}
          <ResizablePanel defaultSize={40} minSize={25}>
            <ChatPanel
              onQueryAI={queryAI}
              isVisible={true}
              onToggle={() => { }}
              transcriptSegments={finalSegments}
            />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>

      {/* Error Toast (if needed) */}
      {transcriptionError && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-red-500/90 text-white text-[11px] px-4 py-2 rounded-md shadow-lg animate-fade-in">
          {transcriptionError}
        </div>
      )}
    </div>
  );
}

export default App;
