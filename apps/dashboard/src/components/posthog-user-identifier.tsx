"use client"

import { useUser } from "@clerk/nextjs"
import { usePostHog } from "posthog-js/react"
import { useEffect } from "react"

/**
 * PostHogUserIdentifier - Automatically identifies users with PostHog when they sign in with Clerk.
 *
 * This component:
 * - Identifies users with their Clerk ID when signed in
 * - Sets user properties (email, name, creation date)
 * - Resets PostHog when users sign out
 *
 * Should be included in the root layout inside PostHogProvider.
 */
export function PostHogUserIdentifier() {
  const { user, isLoaded } = useUser()
  const posthog = usePostHog()

  useEffect(() => {
    if (!isLoaded || !posthog) return

    if (user) {
      // Identify user with Clerk ID
      posthog.identify(user.id, {
        email: user.primaryEmailAddress?.emailAddress,
        name: user.fullName,
        created_at: user.createdAt,
        first_name: user.firstName,
        last_name: user.lastName,
      })
    } else {
      // Reset on sign out - creates new anonymous user
      posthog.reset()
    }
  }, [isLoaded, user, posthog])

  return null
}
