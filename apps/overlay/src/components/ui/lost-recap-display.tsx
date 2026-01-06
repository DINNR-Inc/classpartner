"use client"

import { cn } from "@/lib/utils"
import { ChevronDown, BookOpen, ListChecks, Lightbulb, HelpCircle, CheckCircle2 } from "lucide-react"
import { useState } from "react"
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "./collapsible"
import { Markdown } from "./markdown"

export interface LostRecapData {
    summary?: string[]
    prerequisites?: string[]
    steps?: string[]
    workedExample?: {
        title: string
        steps: string[]
        answer: string
    } | null
    selfCheck?: Array<{
        question: string
        answer: string
    }>
}

interface LostRecapDisplayProps {
    data: LostRecapData
    className?: string
}

export function LostRecapDisplay({ data, className }: LostRecapDisplayProps) {
    const [revealedAnswers, setRevealedAnswers] = useState<Set<number>>(new Set())

    const toggleAnswer = (index: number) => {
        setRevealedAnswers(prev => {
            const next = new Set(prev)
            if (next.has(index)) {
                next.delete(index)
            } else {
                next.add(index)
            }
            return next
        })
    }

    return (
        <div className={cn("space-y-3", className)}>
            {/* Summary Section */}
            {data.summary && data.summary.length > 0 && (
                <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-medium text-amber-400/80">
                        <BookOpen className="size-3" />
                        Quick Recap
                    </div>
                    <ul className="space-y-1 pl-4">
                        {data.summary.map((item, index) => (
                            <li key={index} className="text-[11px] text-white/80 list-disc list-outside">
                                <Markdown className="inline ai-markdown-content [&_p]:inline [&_p]:m-0">{item}</Markdown>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Prerequisites Section */}
            {data.prerequisites && data.prerequisites.length > 0 && (
                <Collapsible defaultOpen={false}>
                    <CollapsibleTrigger className="flex items-center gap-1.5 text-[10px] font-medium text-blue-400/80 hover:text-blue-400 transition-colors group w-full">
                        <ListChecks className="size-3" />
                        Prerequisites to Review
                        <ChevronDown className="size-3 ml-auto transition-transform group-data-[state=open]:rotate-180" />
                    </CollapsibleTrigger>
                    <CollapsibleContent className="mt-1.5">
                        <ul className="space-y-1 pl-4">
                            {data.prerequisites.map((item, index) => (
                                <li key={index} className="text-[10px] text-white/60 list-disc list-outside">
                                    <Markdown className="inline ai-markdown-content [&_p]:inline [&_p]:m-0">{item}</Markdown>
                                </li>
                            ))}
                        </ul>
                    </CollapsibleContent>
                </Collapsible>
            )}

            {/* Step-by-Step Explanation */}
            {data.steps && data.steps.length > 0 && (
                <Collapsible defaultOpen={true}>
                    <CollapsibleTrigger className="flex items-center gap-1.5 text-[10px] font-medium text-emerald-400/80 hover:text-emerald-400 transition-colors group w-full">
                        <Lightbulb className="size-3" />
                        Step-by-Step Explanation
                        <ChevronDown className="size-3 ml-auto transition-transform group-data-[state=open]:rotate-180" />
                    </CollapsibleTrigger>
                    <CollapsibleContent className="mt-1.5">
                        <ol className="space-y-1.5 pl-4">
                            {data.steps.map((step, index) => (
                                <li key={index} className="text-[11px] text-white/80 list-decimal list-outside">
                                    <Markdown className="inline ai-markdown-content [&_p]:inline [&_p]:m-0">{step}</Markdown>
                                </li>
                            ))}
                        </ol>
                    </CollapsibleContent>
                </Collapsible>
            )}

            {/* Worked Example */}
            {data.workedExample && (
                <Collapsible defaultOpen={false}>
                    <CollapsibleTrigger className="flex items-center gap-1.5 text-[10px] font-medium text-purple-400/80 hover:text-purple-400 transition-colors group w-full">
                        <CheckCircle2 className="size-3" />
                        Worked Example: {data.workedExample.title}
                        <ChevronDown className="size-3 ml-auto transition-transform group-data-[state=open]:rotate-180" />
                    </CollapsibleTrigger>
                    <CollapsibleContent className="mt-1.5 space-y-2">
                        <ol className="space-y-1 pl-4">
                            {data.workedExample.steps.map((step, index) => (
                                <li key={index} className="text-[10px] text-white/70 list-decimal list-outside">
                                    <Markdown className="inline ai-markdown-content [&_p]:inline [&_p]:m-0">{step}</Markdown>
                                </li>
                            ))}
                        </ol>
                        <div className="bg-purple-500/10 border border-purple-500/20 rounded-md px-2 py-1.5">
                            <span className="text-[9px] text-purple-400 font-medium">Answer: </span>
                            <Markdown className="inline text-[10px] text-white/80 ai-markdown-content [&_p]:inline [&_p]:m-0">{data.workedExample.answer}</Markdown>
                        </div>
                    </CollapsibleContent>
                </Collapsible>
            )}

            {/* Self-Check Questions */}
            {data.selfCheck && data.selfCheck.length > 0 && (
                <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-medium text-cyan-400/80">
                        <HelpCircle className="size-3" />
                        Test Your Understanding
                    </div>
                    <div className="space-y-2">
                        {data.selfCheck.map((item, index) => (
                            <div key={index} className="bg-white/5 border border-white/10 rounded-lg p-2">
                                <div className="text-[10px] text-white/80 font-medium mb-1">
                                    Q{index + 1}: <Markdown className="inline ai-markdown-content [&_p]:inline [&_p]:m-0">{item.question}</Markdown>
                                </div>
                                {revealedAnswers.has(index) ? (
                                    <div className="bg-cyan-500/10 border border-cyan-500/20 rounded px-2 py-1 mt-1">
                                        <span className="text-[9px] text-cyan-400">Answer: </span>
                                        <Markdown className="inline text-[10px] text-white/70 ai-markdown-content [&_p]:inline [&_p]:m-0">{item.answer}</Markdown>
                                    </div>
                                ) : (
                                    <button
                                        onClick={() => toggleAnswer(index)}
                                        className="text-[9px] text-cyan-400 hover:text-cyan-300 transition-colors"
                                    >
                                        Show Answer
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}

/**
 * Parse the AI response to extract structured data
 */
export function parseLostRecapResponse(text: string): LostRecapData | null {
    if (!text) return null

    // Try to parse as JSON
    try {
        // Strip markdown code fences if present
        const cleaned = text
            .replace(/```(?:json)?/gi, '')
            .replace(/```/g, '')
            .trim()

        const parsed = JSON.parse(cleaned)
        return parsed as LostRecapData
    } catch {
        // Try to find JSON object in the text
        try {
            const start = text.indexOf('{')
            const end = text.lastIndexOf('}')
            if (start !== -1 && end !== -1 && end > start) {
                const jsonStr = text.slice(start, end + 1)
                return JSON.parse(jsonStr) as LostRecapData
            }
        } catch {
            // Fallback: Return the text as a summary
            return {
                summary: text.split('\n').filter(line => line.trim()).slice(0, 6),
                prerequisites: [],
                steps: [],
                workedExample: null,
                selfCheck: []
            }
        }
    }

    return null
}
