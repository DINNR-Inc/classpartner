import { useEffect, useState } from "react"
import { Disc, Pause } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { LiveWaveform } from "@/components/ui/live-waveform"
import { AudioSourceSelector, type AudioSource } from "@/components/ui/audio-source-selector"
import { Separator } from "@/components/ui/separator"

interface HeaderBarProps {
  isRecording: boolean;
  connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
  connectionQuality: { quality: 'good' | 'fair' | 'poor'; latency?: number } | null;
  audioSource: AudioSource;
  onAudioSourceChange: (source: AudioSource) => void;
  selectedDevice: string;
  isMuted: boolean;
  micGain: number;
  onMicGainChange: (gain: number) => void;
  onRecordToggle: () => void;
  sampleRateWarning?: string | null;
}

export function HeaderBar({
  isRecording,
  connectionStatus,
  connectionQuality,
  audioSource,
  onAudioSourceChange,
  selectedDevice,
  isMuted,
  micGain,
  onMicGainChange,
  onRecordToggle,
  sampleRateWarning,
}: HeaderBarProps) {
  // Timer state - accumulates across sessions, only resets on app refresh
  const [elapsedTime, setElapsedTime] = useState(0);

  // Update elapsed time every second while recording
  useEffect(() => {
    if (!isRecording) return;

    const interval = setInterval(() => {
      setElapsedTime(prev => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [isRecording]);

  // Format time as HH:MM:SS
  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Map app state to UI state for waveform
  // If recording but muted, we might want to show flat line or something,
  // but LiveWaveform takes "active" prop.
  // App "isRecording" implies we are sending audio.

  const showWaveform = isRecording && !isMuted;
  const showProcessing = connectionStatus === 'connecting';
  // Maybe connecting = processing visual?

  // Visual feedback for connection quality
  const getBarColor = () => {
    if (!isRecording) return undefined;
    if (connectionQuality?.quality === 'poor') return '#ef4444'; // red-500
    if (connectionQuality?.quality === 'fair') return '#eab308'; // yellow-500
    return undefined; // use default text color
  };

  return (
    <div
      className="flex w-full items-center justify-center p-2 border-b border-white/10 bg-background/80 backdrop-blur-md"
      style={{ WebkitAppRegion: 'drag' } as any}
    >
      <div className="w-full max-w-4xl mx-auto flex items-center justify-center">
        <Card className="m-0 w-full border-0 shadow-none bg-transparent">
          <div className="flex items-center justify-between gap-3 p-1">

            {/* Waveform Visualization Area - Takes available space */}
            <div className="flex-1 min-w-0" style={{ WebkitAppRegion: 'no-drag' } as any}>
              <div
                className={cn(
                  "relative h-8 md:h-10 rounded-full px-2 w-full overflow-hidden",
                  "bg-secondary/40 border border-white/5 backdrop-blur-sm"
                )}
              >
                {/* Waveform fills the entire container */}
                <LiveWaveform
                  active={showWaveform}
                  processing={showProcessing}
                  deviceId={selectedDevice}
                  barColor={getBarColor()}
                  barWidth={3}
                  barGap={1}
                  barRadius={4}
                  fadeEdges={true}
                  fadeWidth={24}
                  sensitivity={1.8}
                  smoothingTimeConstant={0.85}
                  height="100%"
                  historySize={300}
                  mode="static"
                  className={cn(
                    "absolute inset-0 transition-opacity duration-300",
                    !isRecording && "opacity-0"
                  )}
                />
                {!isRecording && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-foreground/50 text-[10px] font-medium whitespace-nowrap">
                      Start Recording
                    </span>
                  </div>
                )}
                {/* Sample Rate Warning (Bluetooth) */}
                {sampleRateWarning && isRecording && (
                  <div className="absolute top-1 right-2 z-10">
                    <div className="bg-yellow-500/90 text-black px-2 py-0.5 rounded-full text-[9px] font-medium shadow-md" title={sampleRateWarning}>
                      BT
                    </div>
                  </div>
                )}
                {/* Connection Status Text fallback if needed */}
                {connectionStatus === 'error' && (
                  <div className="absolute inset-0 flex items-center justify-center bg-background/80">
                    <span className="text-red-500 text-[10px] font-medium whitespace-nowrap">
                      Connection Error
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-2 shrink-0" style={{ WebkitAppRegion: 'no-drag' } as any}>

              {/* Audio Source Selector */}
              <AudioSourceSelector
                value={audioSource}
                onValueChange={onAudioSourceChange}
                disabled={isRecording}
              />

              <Separator orientation="vertical" className="mx-1 h-6 bg-white/10" />

              {/* Mic Boost Slider - Only show for microphone mode */}
              {audioSource === 'microphone' && (
                <>
                  <div className="flex items-center gap-2 px-2">
                    <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">Boost</span>
                    <div className="relative w-16 h-1 bg-white/10 rounded-full group cursor-pointer">
                      <input
                        type="range"
                        min="0.5"
                        max="2"
                        step="0.1"
                        value={micGain}
                        onChange={(e) => onMicGainChange(parseFloat(e.target.value))}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        title={`Mic Gain: ${micGain.toFixed(1)}x`}
                      />
                      <div
                        className="absolute left-0 top-0 h-full bg-primary rounded-full transition-all group-hover:bg-primary/90"
                        style={{ width: `${((micGain - 0.5) / 1.5) * 100}%` }}
                      />
                      <div
                        className="absolute top-1/2 -translate-y-1/2 size-2.5 bg-white rounded-full shadow-md border border-white/20 pointer-events-none transition-transform group-hover:scale-110"
                        style={{ left: `calc(${((micGain - 0.5) / 1.5) * 100}% - 5px)` }}
                      />
                    </div>
                  </div>

                  <Separator orientation="vertical" className="mx-1 h-6 bg-white/10" />
                </>
              )}

              {!isRecording ? (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onRecordToggle}
                  disabled={isMuted || connectionStatus === 'connecting'}
                  aria-label="Start recording"
                  className="hover:bg-white/10"
                >
                  <Disc className="h-5 w-5 text-red-500" />
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onRecordToggle}
                  disabled={connectionStatus === 'connecting'}
                  aria-label="Stop recording"
                  className="hover:bg-white/10"
                >
                  <Pause className="h-5 w-5 text-red-500 animate-pulse" />
                </Button>
              )}

              {/* Timer Display - hidden on very small screens */}
              <span className={cn(
                "font-mono text-sm tabular-nums shrink-0 hidden min-[450px]:inline pr-2",
                isRecording ? "text-white" : "text-white/50"
              )}>
                {formatTime(elapsedTime)}
              </span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
