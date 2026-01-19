/**
 * Analytics Tracker
 *
 * Safe wrapper functions for tracking events with PostHog.
 * Handles cases where PostHog is not initialized and provides error handling.
 */

import posthog from 'posthog-js'
import { usePostHog } from 'posthog-js/react'
import { useCallback } from 'react'

/**
 * Track an event with PostHog.
 *
 * Safe wrapper that handles cases where PostHog is not initialized.
 * Can be used in both client components and utility functions.
 *
 * @param eventName - Name of the event to track
 * @param properties - Optional properties to attach to the event
 *
 * @example
 * ```typescript
 * trackEvent('transcription_started', {
 *   class_id: '123',
 *   has_class: true
 * })
 * ```
 */
export function trackEvent(eventName: string, properties?: Record<string, unknown>) {
  try {
    if (typeof window !== 'undefined' && posthog && posthog.__loaded) {
      posthog.capture(eventName, properties)
    }
  } catch (error) {
    console.error('Failed to track event:', eventName, error)
  }
}

/**
 * Hook for tracking events in React components.
 *
 * Provides a `track` function that uses the PostHog React context.
 * Preferred over `trackEvent` in React components for better context integration.
 *
 * @returns Object with track function
 *
 * @example
 * ```typescript
 * function MyComponent() {
 *   const { track } = useTracking()
 *
 *   const handleClick = () => {
 *     track('button_clicked', { button_name: 'submit' })
 *   }
 *
 *   return <button onClick={handleClick}>Submit</button>
 * }
 * ```
 */
export function useTracking() {
  const posthogClient = usePostHog()

  const track = useCallback(
    (eventName: string, properties?: Record<string, unknown>) => {
      try {
        if (posthogClient) {
          posthogClient.capture(eventName, properties)
        }
      } catch (error) {
        console.error('Failed to track event:', eventName, error)
      }
    },
    [posthogClient]
  )

  return { track }
}

/**
 * Identify a user with PostHog.
 *
 * This is typically handled automatically by PostHogUserIdentifier,
 * but can be called manually if needed.
 *
 * @param userId - Unique identifier for the user
 * @param properties - Optional user properties
 *
 * @example
 * ```typescript
 * identifyUser('user_123', {
 *   email: 'user@example.com',
 *   name: 'John Doe'
 * })
 * ```
 */
export function identifyUser(userId: string, properties?: Record<string, unknown>) {
  try {
    if (typeof window !== 'undefined' && posthog && posthog.__loaded) {
      posthog.identify(userId, properties)
    }
  } catch (error) {
    console.error('Failed to identify user:', error)
  }
}

/**
 * Reset PostHog state.
 *
 * Clears the current user identification and creates a new anonymous user.
 * Typically used on sign out.
 *
 * @example
 * ```typescript
 * resetAnalytics()
 * ```
 */
export function resetAnalytics() {
  try {
    if (typeof window !== 'undefined' && posthog && posthog.__loaded) {
      posthog.reset()
    }
  } catch (error) {
    console.error('Failed to reset analytics:', error)
  }
}

/**
 * Track a pageleave event with custom properties.
 *
 * Use this to enrich the automatic $pageleave events with additional context
 * like time spent, scroll depth, or interactions.
 *
 * @param properties - Custom properties to attach to the pageleave event
 *
 * @example
 * ```typescript
 * trackPageLeave({
 *   page_path: '/transcriptions',
 *   time_on_page_ms: 45000,
 *   scroll_depth_percent: 75,
 *   interactions_count: 3,
 *   last_action: 'exported_transcript'
 * })
 * ```
 */
export function trackPageLeave(properties: {
  page_path: string
  time_on_page_ms: number
  scroll_depth_percent?: number
  interactions_count?: number
  last_action?: string
}) {
  try {
    if (typeof window !== 'undefined' && posthog && posthog.__loaded) {
      posthog.capture('$pageleave', properties)
    }
  } catch (error) {
    console.error('Failed to track pageleave event:', error)
  }
}
