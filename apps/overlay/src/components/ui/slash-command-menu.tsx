"use client"

import { cn } from "@/lib/utils"
import { HelpCircle } from "lucide-react"
import React, { useCallback, useEffect, useRef, useState } from "react"

export interface SlashCommand {
    id: string
    label: string
    description: string
    icon?: React.ReactNode
    prefix?: string // What gets inserted when selected (e.g., "/imlost ")
}

export interface SlashCommandMenuProps {
    isOpen: boolean
    onClose: () => void
    onSelect: (command: SlashCommand) => void
    filterText?: string
    commands: SlashCommand[]
    position?: { top: number; left: number }
    className?: string
}

export function SlashCommandMenu({
    isOpen,
    onClose,
    onSelect,
    filterText = "",
    commands,
    className,
}: SlashCommandMenuProps) {
    const [selectedIndex, setSelectedIndex] = useState(0)
    const menuRef = useRef<HTMLDivElement>(null)
    const itemRefs = useRef<(HTMLButtonElement | null)[]>([])

    // Filter commands based on filter text
    const filteredCommands = commands.filter((cmd) => {
        const query = filterText.toLowerCase().replace(/^\//, "")
        if (!query) return true
        return (
            cmd.label.toLowerCase().includes(query) ||
            cmd.description.toLowerCase().includes(query) ||
            cmd.id.toLowerCase().includes(query)
        )
    })

    // Reset selection when filter changes
    useEffect(() => {
        setSelectedIndex(0)
    }, [filterText])

    // Scroll selected item into view
    useEffect(() => {
        const selectedItem = itemRefs.current[selectedIndex]
        if (selectedItem) {
            selectedItem.scrollIntoView({ block: "nearest", behavior: "smooth" })
        }
    }, [selectedIndex])

    // Handle keyboard navigation
    const handleKeyDown = useCallback(
        (e: KeyboardEvent) => {
            if (!isOpen || filteredCommands.length === 0) return

            switch (e.key) {
                case "ArrowDown":
                    e.preventDefault()
                    setSelectedIndex((prev) =>
                        prev < filteredCommands.length - 1 ? prev + 1 : 0
                    )
                    break
                case "ArrowUp":
                    e.preventDefault()
                    setSelectedIndex((prev) =>
                        prev > 0 ? prev - 1 : filteredCommands.length - 1
                    )
                    break
                case "Tab":
                case "Enter":
                    e.preventDefault()
                    if (filteredCommands[selectedIndex]) {
                        onSelect(filteredCommands[selectedIndex])
                    }
                    break
                case "Escape":
                    e.preventDefault()
                    onClose()
                    break
            }
        },
        [isOpen, filteredCommands, selectedIndex, onSelect, onClose]
    )

    useEffect(() => {
        if (isOpen) {
            window.addEventListener("keydown", handleKeyDown)
        }
        return () => {
            window.removeEventListener("keydown", handleKeyDown)
        }
    }, [isOpen, handleKeyDown])

    // Close on click outside
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                onClose()
            }
        }

        if (isOpen) {
            document.addEventListener("mousedown", handleClickOutside)
        }
        return () => {
            document.removeEventListener("mousedown", handleClickOutside)
        }
    }, [isOpen, onClose])

    if (!isOpen || filteredCommands.length === 0) return null

    return (
        <div
            ref={menuRef}
            className={cn(
                "absolute bottom-full left-0 mb-2 w-72",
                "bg-[#1a1d21] border border-white/[0.08] rounded-lg shadow-xl",
                "overflow-hidden z-50",
                "animate-in fade-in slide-in-from-bottom-2 duration-150",
                className
            )}
        >
            {/* Command list - minimal style */}
            <div className="py-1">
                {filteredCommands.map((command, index) => (
                    <button
                        key={command.id}
                        ref={(el) => { itemRefs.current[index] = el }}
                        onClick={() => onSelect(command)}
                        className={cn(
                            "w-full flex items-center gap-3 px-3 py-2.5",
                            "transition-colors duration-75",
                            index === selectedIndex
                                ? "bg-white/[0.06]"
                                : "hover:bg-white/[0.04]"
                        )}
                    >
                        {/* Icon - larger, in a subtle container */}
                        <div
                            className={cn(
                                "size-9 rounded-lg flex items-center justify-center shrink-0",
                                "bg-white/[0.06] text-white/50"
                            )}
                        >
                            {command.icon || <HelpCircle className="size-4" />}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0 text-left">
                            <div className="text-[12px] font-medium text-white/90">
                                {command.label}
                            </div>
                            <div className="text-[11px] text-white/40 truncate">
                                {command.description}
                            </div>
                        </div>
                    </button>
                ))}
            </div>
        </div>
    )
}

// Default commands
export const defaultSlashCommands: SlashCommand[] = [
    {
        id: "imlost",
        label: "I'm Lost",
        description: "Get a quick recap of what you missed",
        icon: <HelpCircle className="size-4" />,
        prefix: "/imlost ",
    },
]

