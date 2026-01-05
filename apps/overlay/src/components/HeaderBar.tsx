import { useEffect, useState } from "react"
import { Volume2 } from "lucide-react"

import { cn } from "@/lib/utils"
import { AudioSourceSelector, type AudioSource } from "@/components/ui/audio-source-selector"
import { Separator } from "@/components/ui/separator"

interface HeaderBarProps {
  isRecording: boolean;
  connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
  audioSource: AudioSource;
  onAudioSourceChange: (source: AudioSource) => void;
  micGain: number;
  onMicGainChange: (gain: number) => void;
  onRecordToggle: () => void;
  sampleRateWarning?: string | null;
}

export function HeaderBar({
  isRecording,
  connectionStatus,
  audioSource,
  onAudioSourceChange,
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


  return (
    <div
      className="flex w-full items-center justify-between px-3 py-2 border-b border-white/10 bg-[#1a1d21]"
      style={{ WebkitAppRegion: 'drag' } as any}
    >
      {/* Left: Audio controls */}
      <div className="flex items-center gap-3 shrink-0" style={{ WebkitAppRegion: 'no-drag' } as any}>
        {/* Audio Source Selector */}
        <AudioSourceSelector
          value={audioSource}
          onValueChange={onAudioSourceChange}
          disabled={isRecording}
        />

        {/* Mic Boost Slider - Only show for microphone mode */}
        {audioSource === 'microphone' && (
          <>
            <Separator orientation="vertical" className="h-6 bg-white/10" />
            <div className="flex items-center gap-2">
              <Volume2 className="h-3.5 w-3.5 text-white/60 shrink-0" />
              <div className="relative w-20 h-1 bg-white/10 rounded-full group cursor-pointer">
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
                  className="absolute left-0 top-0 h-full bg-white rounded-full transition-all"
                  style={{ width: `${((micGain - 0.5) / 1.5) * 100}%` }}
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 size-3 bg-white rounded-full shadow-md pointer-events-none transition-transform group-hover:scale-110"
                  style={{ left: `calc(${((micGain - 0.5) / 1.5) * 100}% - 6px)` }}
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Center: Status indicators */}
      <div className="flex items-center gap-3" style={{ WebkitAppRegion: 'no-drag' } as any}>
        <span className="text-[11px] font-semibold tracking-wider text-white/90 uppercase">
          Live Transcript
        </span>

        {isRecording && (
          <div className="flex items-center gap-2 px-2 py-1 bg-red-500/10 border border-red-500/20 rounded">
            <div className="size-1.5 rounded-full bg-red-500 animate-pulse" />
            <span className="text-[10px] text-red-400 font-medium">REC</span>
          </div>
        )}

        {/* Sample Rate Warning */}
        {sampleRateWarning && isRecording && (
          <div className="bg-yellow-500/90 text-black px-2 py-0.5 rounded-full text-[9px] font-medium" title={sampleRateWarning}>
            BT
          </div>
        )}
      </div>

      {/* Right: Recording controls & Timer */}
      <div className="flex items-center gap-3 shrink-0" style={{ WebkitAppRegion: 'no-drag' } as any}>
        {/* Record/Pause Button */}
        <button
          onClick={onRecordToggle}
          disabled={connectionStatus === 'connecting'}
          aria-label={isRecording ? "Stop recording" : "Start recording"}
          className={cn(
            "flex items-center justify-center shrink-0",
            "h-8 w-8 rounded-full",
            "border-2",
            isRecording ? "border-red-500 bg-red-500/20" : "border-white/30",
            "hover:border-white/50 transition-colors",
            "disabled:opacity-50 disabled:cursor-not-allowed"
          )}
        >
          <div className={cn(
            "rounded-sm transition-all",
            isRecording
              ? "h-3.5 w-3.5 bg-red-500"
              : "h-2.5 w-2.5 bg-red-500/70"
          )} />
        </button>

        {/* Timer */}
        <span className={cn(
          "font-mono text-sm tabular-nums shrink-0",
          isRecording ? "text-white" : "text-white/50"
        )}>
          {formatTime(elapsedTime)}
        </span>
      </div>
    </div>
  )
}
