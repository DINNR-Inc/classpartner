"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

interface ShiftCardProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string
  topContent?: React.ReactNode
  middleContent?: React.ReactNode
  topAnimateContent?: React.ReactNode
  bottomContent?: React.ReactNode
}

const ShiftCardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ children, ...props }, ref) => (
  <div ref={ref} {...props}>
    {children}
  </div>
))
ShiftCardHeader.displayName = "ShiftCardHeader"

interface ShiftCardContentProps extends React.HTMLAttributes<HTMLDivElement> {
  isHovered: boolean
}
const ShiftCardContent = React.forwardRef<
  HTMLDivElement,
  ShiftCardContentProps
>(({ isHovered, children, ...divProps }, ref) => {
  return (
    <div
      ref={ref}
      className={divProps.className}
      style={{
        opacity: isHovered ? 1 : 0,
        pointerEvents: isHovered ? 'auto' : 'none',
        transition: 'opacity 0.15s ease-in-out'
      }}
    >
      {children}
    </div>
  )
})
ShiftCardContent.displayName = "ShiftCardContent"

const ShiftCard = React.forwardRef<HTMLDivElement, ShiftCardProps>(
  (
    {
      className,
      topContent,
      topAnimateContent,
      middleContent,
      bottomContent,
      ...props
    },
    ref
  ) => {
    const [isHovered, setHovered] = React.useState(false)
    const handleMouseEnter = () => setHovered(true)
    const handleMouseLeave = () => setHovered(false)
    const handleTouchStart = () => setHovered(true)

    return (
      <div
        ref={ref}
        className={cn(
          "w-full",
          "group relative flex flex-col justify-between overflow-hidden rounded-xl p-2 text-sm",
          "hover:cursor-pointer",
          // Glassmorphism effect
          "backdrop-blur-xl bg-white/40 dark:bg-black/20",
          "border border-white/20 dark:border-white/10",
          "shadow-[0_8px_32px_0_rgba(0,0,0,0.08)]",
          "dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.4)]",
          className
        )}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onTouchStart={handleTouchStart}
        {...props}
      >
        <ShiftCardHeader className="flex w-full flex-col relative mb-1">
          <div className="w-full">
            {topContent}
            <div
              style={{
                opacity: isHovered ? 1 : 0,
                maxHeight: isHovered ? '100px' : '0',
                overflow: 'hidden',
                transition: 'opacity 0.15s ease-in-out, max-height 0.15s ease-in-out'
              }}
            >
              {topAnimateContent}
            </div>
          </div>
        </ShiftCardHeader>

        <div
          className="flex-1 flex items-center"
          style={{
            opacity: !isHovered ? 1 : 0,
            transition: 'opacity 0.15s ease-in-out'
          }}
        >
          {middleContent}
        </div>

        <ShiftCardContent
          isHovered={isHovered}
          className="w-full"
        >
          {bottomContent}
        </ShiftCardContent>
      </div>
    )
  }
)

ShiftCard.displayName = "ShiftCard"

export { ShiftCard, ShiftCardHeader, ShiftCardContent }
export default ShiftCard
