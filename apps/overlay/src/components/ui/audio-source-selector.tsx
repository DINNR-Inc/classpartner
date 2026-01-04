import { useEffect, useState } from "react"
import { Check, ChevronsUpDown, Headphones, Monitor } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

export type AudioSource = 'system' | 'microphone'

export interface AudioSourceSelectorProps {
  value?: AudioSource
  onValueChange?: (source: AudioSource) => void
  disabled?: boolean
  className?: string
}

const audioSources: Array<{ value: AudioSource; label: string; icon: typeof Monitor; description: string }> = [
  {
    value: 'system',
    label: 'System Audio',
    icon: Monitor,
    description: 'Capture audio from speakers/headphones'
  },
  {
    value: 'microphone',
    label: 'Microphone',
    icon: Headphones,
    description: 'Capture from microphone input'
  }
]

export function AudioSourceSelector({
  value = 'microphone',
  onValueChange,
  disabled,
  className,
}: AudioSourceSelectorProps) {
  const [selectedSource, setSelectedSource] = useState<AudioSource>(value)

  // Update internal state when controlled value changes
  useEffect(() => {
    if (value !== undefined) {
      setSelectedSource(value)
    }
  }, [value])

  const currentSource = audioSources.find((s) => s.value === selectedSource) || audioSources[1]
  const CurrentIcon = currentSource.icon

  const handleSourceSelect = (source: AudioSource) => {
    setSelectedSource(source)
    onValueChange?.(source)
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={cn(
            "hover:bg-accent flex w-44 cursor-pointer items-center gap-1.5",
            className
          )}
          disabled={disabled}
        >
          <CurrentIcon className="h-4 w-4 flex-shrink-0" />
          <span className="flex-1 truncate text-left text-xs">
            {currentSource.label}
          </span>
          <ChevronsUpDown className="h-3 w-3 flex-shrink-0" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center" side="top" className="w-64">
        {audioSources.map((source) => {
          const Icon = source.icon
          return (
            <DropdownMenuItem
              key={source.value}
              onClick={() => handleSourceSelect(source.value)}
              className="flex flex-col items-start gap-1 py-3"
            >
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4" />
                  <span className="font-medium">{source.label}</span>
                </div>
                {selectedSource === source.value && (
                  <Check className="h-4 w-4 flex-shrink-0 text-primary" />
                )}
              </div>
              <span className="text-xs text-muted-foreground pl-6">
                {source.description}
              </span>
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
