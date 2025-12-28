import { useEffect, useState } from "react"
import { Volume2 } from "lucide-react"

import { cn } from "@/lib/utils"
import { MicSelector } from "@/components/ui/mic-selector"

interface HeaderBarProps {
  isRecording: boolean;
  connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
  connectionQuality: { quality: 'good' | 'fair' | 'poor'; latency?: number } | null;
  selectedDevice: string;
  onDeviceChange: (deviceId: string) => void;
  isMuted: boolean;
  onMutedChange: (muted: boolean) => void;
  micGain: number;
  onMicGainChange: (gain: number) => void;
  onRecordToggle: () => void;
}

export function HeaderBar({
  isRecording,
  connectionStatus,
  selectedDevice,
  onDeviceChange,
  isMuted,
  onMutedChange,
  micGain,
  onMicGainChange,
  onRecordToggle,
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
    <div className="flex w-full items-center px-3 py-2 bg-[#1a1d21] gap-2">
      {/* Left: Mic Selector + Volume Slider - always visible, shrinks */}
      <div className="flex items-center gap-2 shrink min-w-0">
        <MicSelector
          value={selectedDevice}
          onValueChange={onDeviceChange}
          muted={isMuted}
          onMutedChange={onMutedChange}
          disabled={isRecording}
          className="max-w-[160px]"
        />

        {/* Volume/Gain Slider */}
        <div className="flex items-center gap-2 shrink-0">
          <Volume2 className="h-3.5 w-3.5 text-white/60 shrink-0" />
          <div className="relative w-20 h-1 bg-white/20 rounded-full group cursor-pointer">
            {/* Track fill */}
            <div
              className="absolute left-0 top-0 h-full bg-white/50 rounded-full transition-all"
              style={{ width: `${(micGain / 3) * 100}%` }}
            />
            {/* Thumb */}
            <div
              className="absolute top-1/2 -translate-y-1/2 size-3 bg-white rounded-full shadow-md pointer-events-none transition-transform group-hover:scale-110"
              style={{ left: `calc(${(micGain / 3) * 100}% - 6px)` }}
            />
            {/* Hidden input for interaction */}
            <input
              type="range"
              min="0"
              max="3"
              step="0.1"
              value={micGain}
              onChange={(e) => onMicGainChange(parseFloat(e.target.value))}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
              title={`${micGain.toFixed(1)}x`}
            />
          </div>
        </div>
      </div>

      {/* Center: Spacer */}
      <div className="flex-1" />

      {/* Right: Recording Controls & Timer */}
      <div className="flex items-center gap-3 shrink-0">
        {/* Stop/Record Button */}
        <button
          onClick={onRecordToggle}
          disabled={connectionStatus === 'connecting'}
          aria-label={isRecording ? "Stop recording" : "Start recording"}
          className={cn(
            "relative flex items-center justify-center shrink-0",
            "h-8 w-8 rounded-full",
            "border-2 border-white/30",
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

        {/* Timer Display - hidden on very small screens */}
        <span className={cn(
          "font-mono text-sm tabular-nums shrink-0 hidden min-[450px]:inline pr-2",
          isRecording ? "text-white" : "text-white/50"
        )}>
          {formatTime(elapsedTime)}
        </span>
      </div>
    </div>
  )
}
