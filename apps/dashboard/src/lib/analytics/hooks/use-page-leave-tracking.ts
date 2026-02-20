/**
 * usePageLeaveTracking Hook
 *
 * Automatically tracks enhanced $pageleave events when the component unmounts
 * with metrics like time on page, scroll depth, and interaction count.
 */

'use client'

import { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { trackPageLeave } from '../tracker'

export type PageLeaveTrackingOptions = {
  /**
   * Track how far the user scrolled on the page (as a percentage)
   * @default false
   */
  trackScrollDepth?: boolean

  /**
   * Track the number of user interactions (clicks, keypresses)
   * @default false
   */
  trackInteractions?: boolean
}

/**
 * Hook to track enhanced $pageleave events with custom properties.
 *
 * This hook automatically tracks when users leave the page and includes
 * metrics like time spent, scroll depth, and interaction count.
 *
 * @param options - Configuration options for tracking behavior
 * @returns Object with setLastAction function to record the last user action
 *
 * @example
 * ```typescript
 * function MyPage() {
 *   const { setLastAction } = usePageLeaveTracking({
 *     trackScrollDepth: true,
 *     trackInteractions: true
 *   })
 *
 *   const handleExport = () => {
 *     setLastAction('exported_transcript')
 *     // ... export logic
 *   }
 *
 *   return <div>...</div>
 * }
 * ```
 */
export function usePageLeaveTracking(options?: PageLeaveTrackingOptions) {
  const pathname = usePathname()
  const pageLoadTime = useRef(Date.now())
  const interactionsCount = useRef(0)
  const maxScrollDepth = useRef(0)
  const lastAction = useRef<string | undefined>(undefined)

  // Track scroll depth
  useEffect(() => {
    if (!options?.trackScrollDepth) return

    const handleScroll = () => {
      const windowHeight = window.innerHeight
      const documentHeight = document.documentElement.scrollHeight
      const scrollTop = window.scrollY

      // Calculate scroll percentage
      const scrollPercent = Math.round(
        (scrollTop / (documentHeight - windowHeight)) * 100
      )

      // Track maximum scroll depth
      maxScrollDepth.current = Math.max(maxScrollDepth.current, scrollPercent || 0)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [options?.trackScrollDepth])

  // Track interactions
  useEffect(() => {
    if (!options?.trackInteractions) return

    const handleInteraction = () => {
      interactionsCount.current += 1
    }

    document.addEventListener('click', handleInteraction)
    document.addEventListener('keydown', handleInteraction)

    return () => {
      document.removeEventListener('click', handleInteraction)
      document.removeEventListener('keydown', handleInteraction)
    }
  }, [options?.trackInteractions])

  // Track pageleave on unmount
  useEffect(() => {
    const startTime = pageLoadTime.current

    return () => {
      const timeOnPage = Date.now() - startTime

      trackPageLeave({
        page_path: pathname,
        time_on_page_ms: timeOnPage,
        scroll_depth_percent: options?.trackScrollDepth ? maxScrollDepth.current : undefined,
        interactions_count: options?.trackInteractions ? interactionsCount.current : undefined,
        last_action: lastAction.current,
      })
    }
  }, [pathname, options?.trackScrollDepth, options?.trackInteractions])

  // Return function to update last action
  return {
    /**
     * Set the last action taken by the user before leaving the page.
     *
     * Use this to track what the user was doing right before they left,
     * which can help identify exit triggers.
     *
     * @param action - Description of the last action (e.g., 'exported_pdf', 'clicked_button')
     *
     * @example
     * ```typescript
     * const { setLastAction } = usePageLeaveTracking()
     *
     * const handleExport = () => {
     *   setLastAction('exported_transcript')
     *   // ... export logic
     * }
     * ```
     */
    setLastAction: (action: string) => {
      lastAction.current = action
    },
  }
}
