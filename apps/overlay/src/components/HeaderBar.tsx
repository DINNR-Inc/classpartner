import { Settings, Download } from 'lucide-react';
import { Button } from './ui/button';
import { cn } from '@/lib/utils';

interface HeaderBarProps {
  isRecording: boolean;
  connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
  connectionQuality: { quality: 'good' | 'fair' | 'poor'; latency?: number } | null;
  micGain: number;
  onRecordToggle: () => void;
  onMicGainChange: (gain: number) => void;
}

export function HeaderBar({
  isRecording,
  connectionStatus,
  connectionQuality,
  micGain,
  onRecordToggle,
  onMicGainChange,
}: HeaderBarProps) {
  const handleSettings = () => {
    console.log('Settings clicked');
  };

  const handleDownload = () => {
    console.log('Download clicked');
  };

  const getStatusColor = () => {
    switch (connectionStatus) {
      case 'connected':
        return connectionQuality?.quality === 'poor' ? 'bg-red-500' : 'bg-emerald-500';
      case 'connecting':
        return 'bg-amber-500';
      case 'error':
        return 'bg-red-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getStatusText = () => {
    if (connectionStatus === 'connected' && connectionQuality?.latency) {
      return `Connected`;
    }
    return connectionStatus.charAt(0).toUpperCase() + connectionStatus.slice(1);
  };

  return (
    <div
      className="h-[52px] flex items-center justify-center pl-[80px] pr-4 border-b border-white/10"
      style={{ WebkitAppRegion: 'drag' } as any}
    >
      {/* All controls centered - pl-[80px] leaves room for native traffic lights */}
      <div
        className="flex items-center gap-3"
        style={{ WebkitAppRegion: 'no-drag' } as any}
      >
        {/* Start/Stop button - pill shaped */}
        <button
          onClick={onRecordToggle}
          className={cn(
            "h-8 px-4 rounded-full flex items-center gap-2 text-[12px] font-medium transition-all",
            isRecording
              ? "bg-red-600/90 text-white hover:bg-red-600"
              : "bg-zinc-800 text-white hover:bg-zinc-700 border border-white/10"
          )}
        >
          <div className={cn(
            "size-2 rounded-full",
            isRecording ? "bg-white animate-pulse" : "bg-red-500"
          )} />
          <span>{isRecording ? 'Stop' : 'Start'}</span>
        </button>

        {/* Download button */}
        <Button
          size="icon"
          variant="ghost"
          className="size-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-white/10"
          onClick={handleDownload}
        >
          <Download className="size-4 text-white/70" />
        </Button>

        {/* Settings button */}
        <Button
          size="icon"
          variant="ghost"
          className="size-8 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-white/10"
          onClick={handleSettings}
        >
          <Settings className="size-4 text-white/70" />
        </Button>

        {/* Divider */}
        <div className="w-px h-5 bg-white/10" />

        {/* Mic slider */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-white/50 font-medium">Mic</span>
          <div className="relative w-20 h-1 bg-white/10 rounded-full">
            <input
              type="range"
              min="0.5"
              max="2"
              step="0.1"
              value={micGain}
              onChange={(e) => onMicGainChange(parseFloat(e.target.value))}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <div
              className="absolute left-0 top-0 h-full bg-blue-500 rounded-full"
              style={{ width: `${((micGain - 0.5) / 1.5) * 100}%` }}
            />
            <div
              className="absolute top-1/2 -translate-y-1/2 size-3 bg-white rounded-full shadow-md border border-white/20"
              style={{ left: `calc(${((micGain - 0.5) / 1.5) * 100}% - 6px)` }}
            />
          </div>
          <span className="text-[11px] text-white/70 font-medium min-w-[28px]">
            {micGain.toFixed(1)}x
          </span>
        </div>

        {/* Divider */}
        <div className="w-px h-5 bg-white/10" />

        {/* Connection Status */}
        <div className="flex items-center gap-1.5">
          <div className={cn("size-2 rounded-full", getStatusColor())} />
          <span className="text-[11px] text-white/70 font-medium">
            {getStatusText()}
          </span>
        </div>
      </div>
    </div>
  );
}
