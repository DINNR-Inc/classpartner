# Analytics Implementation

ClassPartner uses [PostHog](https://posthog.com) for product analytics to understand how users interact with the application and improve the user experience.

## Overview

PostHog is integrated into the Next.js dashboard to track:
- User identification and session tracking
- Page views across the application
- Key user actions (transcription lifecycle, class management, etc.)
- Custom events with contextual properties

All tracking is done client-side using the `posthog-js` library. No server-side tracking is implemented since ClassPartner is an Electron desktop app.

## What We Track

### Automatically Tracked

PostHog automatically captures these events without additional code:

- **Pageviews** - Every page navigation within the dashboard
- **Page leave events (`$pageleave`)** - When users leave pages or close tabs
  - **Why it's important:** Without `$pageleave` events, bounce rate and session duration metrics may be inaccurate
  - PostHog uses these events to calculate how long users spend on each page
  - Helps identify pages where users drop off
  - **Enhanced tracking:** You can manually track `$pageleave` with custom properties using `trackPageLeave()` or `usePageLeaveTracking()` hook
- **User identification** - Clerk user ID, email, and name when signed in

### Custom Events

We manually track these user actions:

#### Transcription Events
- `transcription_started` - When a user starts a new transcription
  - Properties: `class_id`, `has_class`, `session_title`, `record_id`
- `transcription_stopped` - When a user stops recording (future implementation)
  - Properties: `session_id`, `duration_ms`, `segment_count`
- `transcription_exported` - When a user exports a transcript to DOCX or PDF
  - Properties: `session_id`, `format` ('docx' | 'pdf'), `segment_count`

#### Class Management Events
- `class_created` - When a user creates a new class
  - Properties: `class_id`, `class_code`, `has_custom_color`, `has_custom_icon`
- `class_updated` - When a user updates class details
  - Properties: `class_id`, `changed_fields[]`
- `class_deleted` - When a user deletes a class
  - Properties: `class_id`
- `class_archived` - When a user archives a class
  - Properties: `class_id`, `is_archived`
- `class_restored` - When a user restores an archived class
  - Properties: `class_id`

#### Future Events (Not Yet Implemented)
- AI interaction events (`ai_question_asked`, `ai_answer_received`)
- Document upload events (`document_uploaded`, `document_removed`)
- Onboarding events (`onboarding_started`, `onboarding_step_viewed`, `onboarding_completed`)

### Manual Page Leave Tracking

You can enrich automatic `$pageleave` events with custom properties to capture additional context about user behavior:

#### Using the Utility Function

For manual tracking in specific scenarios:

```typescript
import { trackPageLeave } from '@/lib/analytics/tracker'

// Before navigation or on component cleanup
trackPageLeave({
  page_path: '/transcriptions/view',
  time_on_page_ms: 45000,
  scroll_depth_percent: 75,
  interactions_count: 5,
  last_action: 'exported_pdf'
})
```

#### Using the React Hook

For automatic tracking with component lifecycle:

```typescript
import { usePageLeaveTracking } from '@/lib/analytics/hooks/use-page-leave-tracking'

function MyPage() {
  const { setLastAction } = usePageLeaveTracking({
    trackScrollDepth: true,      // Track how far user scrolled
    trackInteractions: true       // Track clicks and keypresses
  })

  const handleExport = (format: 'pdf' | 'docx') => {
    setLastAction(`exported_${format}`)
    // ... export logic
  }

  return <div>...</div>
}
```

**Properties captured:**
- `page_path` - The page URL path
- `time_on_page_ms` - How long the user was on the page
- `scroll_depth_percent` - Maximum scroll depth reached (0-100)
- `interactions_count` - Number of clicks and keypresses
- `last_action` - Last action taken before leaving

**Use cases:**
- Track which pages users spend the most time on
- Identify where users are dropping off in a flow
- Understand if users are engaging with content (scroll depth)
- See what action triggered a page leave (e.g., clicked export, then left)

## Setup

### Prerequisites

1. PostHog account - Sign up at [posthog.com](https://posthog.com)
2. PostHog project created
3. API key from PostHog dashboard

### Configuration

1. Add environment variables to `.env.local`:
   ```bash
   NEXT_PUBLIC_POSTHOG_KEY=phc_YOUR_KEY_HERE
   NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
   ```

2. The PostHog provider is already integrated in the root layout (`apps/dashboard/src/app/layout.tsx`)

3. User identification happens automatically via `PostHogUserIdentifier` component when users sign in with Clerk

### PostHog Configuration

The PostHog client is initialized with these settings:

```typescript
posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
  api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST,
  person_profiles: "identified_only",     // Only create profiles for identified users
  capture_pageview: false,                // Manual pageview tracking
  capture_pageleave: true,                // Track when users leave pages
  defaults: '2025-11-30',                 // Use latest PostHog features
  loaded: (posthog) => {
    if (process.env.NODE_ENV === 'development') {
      posthog.debug()                     // Debug mode in development
    }
  },
})
```

## Adding New Events

### 1. Define the Event

Add the event name constant to `apps/dashboard/src/lib/analytics/events.ts`:

```typescript
export const EVENTS = {
  // ... existing events
  MY_NEW_EVENT: 'my_new_event',
} as const
```

### 2. Define Event Properties Type

Add a TypeScript type for the event properties:

```typescript
export type MyNewEventProps = {
  property_one: string
  property_two: number
  optional_property?: boolean
}
```

### 3. Track the Event

Import and use the tracking function in your component:

```typescript
import { trackEvent, EVENTS } from '@/lib/analytics/events'

// In your component or function:
trackEvent(EVENTS.MY_NEW_EVENT, {
  property_one: 'value',
  property_two: 123,
  optional_property: true,
})
```

### 4. For React Components

If tracking within a React component, you can use the `useTracking` hook:

```typescript
import { useTracking } from '@/lib/analytics/tracker'
import { EVENTS } from '@/lib/analytics/events'

function MyComponent() {
  const { track } = useTracking()

  const handleClick = () => {
    track(EVENTS.MY_NEW_EVENT, {
      property_one: 'value',
      property_two: 123,
    })
  }

  return <button onClick={handleClick}>Track Event</button>
}
```

## Event Naming Conventions

Follow these conventions when adding new events:

1. **Use snake_case** - All lowercase with underscores: `class_created`, not `classCreated` or `class-created`
2. **Use past tense** - Events describe actions that happened: `transcription_started`, not `start_transcription`
3. **Be specific but concise** - `class_created` is better than `create` but also better than `user_created_a_new_class`
4. **Group related events** - Use prefixes like `transcription_*`, `class_*`, `ai_*`

## Property Naming Conventions

1. **Use snake_case** - `class_id`, not `classId` or `class-id`
2. **Include units in name** - `duration_ms`, `file_size_bytes`, `response_time_ms`
3. **Use boolean prefixes** - `has_class`, `is_archived`, `has_custom_color`
4. **Be consistent** - Always use `class_id`, never mix with `classId`

## Testing Events

### Development Mode

PostHog debug mode is automatically enabled in development. Check the browser console for PostHog logs.

### Manual Testing

1. Open the dashboard in development mode:
   ```bash
   npm run desktop:dev
   ```

2. Open browser DevTools console

3. Perform actions that should trigger events (create a class, start transcription, etc.)

4. Check the console for PostHog debug logs:
   ```
   [PostHog] Tracking event: class_created
   ```

5. Verify in PostHog dashboard:
   - Go to PostHog → Activity → Live Events
   - You should see events appearing in real-time

### Verify Event Properties

In the browser console, you can manually check what PostHog is tracking:

```javascript
// Check if PostHog is loaded
posthog.__loaded

// Get current distinct ID (user ID or anonymous ID)
posthog.get_distinct_id()

// Check user properties
posthog.get_property('email')
```

## Privacy Considerations

### What We Track

- **User identification**: Clerk user ID (UUID), email address, name, creation date
- **Event properties**: Only contextual data needed to understand user behavior
- **No sensitive data**: We never track passwords, API keys, transcript content, or personal documents

### Data Retention

PostHog data retention is configured in the PostHog dashboard settings. By default:
- Events are retained for 90 days (configurable)
- User profiles are retained indefinitely until deleted

### User Consent

Since ClassPartner is a desktop application for personal use:
- Analytics are enabled by default
- Users can disable analytics by removing the PostHog environment variables
- No cookie consent banner is needed (desktop app, not a website)

## Viewing Analytics

### PostHog Dashboard

1. Log in to [PostHog](https://app.posthog.com)
2. Navigate to your ClassPartner project
3. Key sections:
   - **Activity → Live Events**: See events in real-time
   - **Activity → Events**: Historical event data
   - **People**: User profiles and their event history
   - **Insights**: Create charts and dashboards

### Useful Queries

**Most active users:**
- Go to Insights → Create new insight
- Event: Any event
- Group by: User
- Visualize as: Table or Bar chart

**Transcription export trends:**
- Event: `transcription_exported`
- Break down by: `format` property
- Visualize as: Line chart over time

**Class creation over time:**
- Event: `class_created`
- Visualize as: Line chart
- See growth trends

## Troubleshooting

### Events not appearing in PostHog

1. **Check environment variables** - Ensure `NEXT_PUBLIC_POSTHOG_KEY` and `NEXT_PUBLIC_POSTHOG_HOST` are set correctly
2. **Check console for errors** - Look for PostHog-related errors in browser DevTools
3. **Verify initialization** - In console, run `posthog.__loaded` (should return `true`)
4. **Check network tab** - Look for requests to `posthog.com` or your PostHog host
5. **Try debug mode** - In development, PostHog debug mode is enabled automatically

### User not identified

1. **Check Clerk authentication** - User must be signed in with Clerk
2. **Check console** - Look for PostHogUserIdentifier logs
3. **Verify distinct ID** - In console, run `posthog.get_distinct_id()` (should be Clerk user ID, not a random string)

### Events tracked but properties missing

1. **Check TypeScript types** - Ensure event properties match the defined types
2. **Check console logs** - Event properties are logged in debug mode
3. **Verify event call** - Make sure all required properties are passed to `trackEvent()`

## Best Practices

1. **Track sparingly** - Only track events that provide valuable insights
2. **Use TypeScript types** - Always define types for event properties
3. **Test before deploying** - Verify events appear correctly in PostHog dashboard
4. **Document new events** - Update this file when adding new event types
5. **Respect user privacy** - Never track sensitive or personal data
6. **Handle errors gracefully** - All tracking functions already have try-catch error handling
7. **Keep properties minimal** - Only include properties you'll actually use in analysis

## References

- [PostHog Documentation](https://posthog.com/docs)
- [PostHog React Integration](https://posthog.com/docs/libraries/react)
- [PostHog Next.js Integration](https://posthog.com/docs/libraries/next-js)
- [Event Naming Best Practices](https://posthog.com/docs/data/events)
