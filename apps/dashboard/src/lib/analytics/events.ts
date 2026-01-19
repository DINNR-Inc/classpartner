/**
 * Analytics Events
 *
 * Centralized event name constants and TypeScript types for PostHog tracking.
 *
 * Usage:
 * ```typescript
 * import { trackEvent, EVENTS } from '@/lib/analytics/events'
 *
 * trackEvent(EVENTS.TRANSCRIPTION_STARTED, {
 *   class_id: '123',
 *   has_class: true,
 *   session_title: 'Lecture 1'
 * })
 * ```
 */

// ============================================================================
// Event Name Constants
// ============================================================================

export const EVENTS = {
  // Transcription Events
  TRANSCRIPTION_STARTED: 'transcription_started',
  TRANSCRIPTION_STOPPED: 'transcription_stopped',
  TRANSCRIPTION_EXPORTED: 'transcription_exported',
  MANUAL_NOTE_CREATED: 'manual_note_created',

  // Class Management Events
  CLASS_CREATED: 'class_created',
  CLASS_UPDATED: 'class_updated',
  CLASS_DELETED: 'class_deleted',
  CLASS_ARCHIVED: 'class_archived',
  CLASS_RESTORED: 'class_restored',

  // AI Interaction Events
  AI_QUESTION_ASKED: 'ai_question_asked',
  AI_ANSWER_RECEIVED: 'ai_answer_received',

  // Document Events
  DOCUMENT_UPLOADED: 'document_uploaded',
  DOCUMENT_REMOVED: 'document_removed',

  // Onboarding Events
  ONBOARDING_STARTED: 'onboarding_started',
  ONBOARDING_STEP_VIEWED: 'onboarding_step_viewed',
  ONBOARDING_COMPLETED: 'onboarding_completed',

  // Page Events
  PAGE_LEAVE: '$pageleave',
} as const

// ============================================================================
// Event Property Types
// ============================================================================

// Transcription Events

export type TranscriptionStartedProps = {
  class_id?: string
  has_class: boolean
  session_title?: string
  record_id?: string
}

export type TranscriptionStoppedProps = {
  session_id?: string
  duration_ms?: number
  segment_count?: number
}

export type TranscriptionExportedProps = {
  session_id: string
  format: 'docx' | 'pdf'
  segment_count?: number
}

export type ManualNoteCreatedProps = {
  has_class: boolean
  class_id?: string
  text_length: number
  segment_count: number
  ai_success: boolean
  processing_time_ms: number
}

// Class Management Events

export type ClassCreatedProps = {
  class_id: string
  class_code: string
  has_custom_color: boolean
  has_custom_icon: boolean
}

export type ClassUpdatedProps = {
  class_id: string
  changed_fields: string[]
}

export type ClassDeletedProps = {
  class_id: string
}

export type ClassArchivedProps = {
  class_id: string
  is_archived: boolean
}

export type ClassRestoredProps = {
  class_id: string
}

// AI Interaction Events

export type AIQuestionAskedProps = {
  question_length: number
  has_context: boolean
  class_id?: string
  session_id?: string
}

export type AIAnswerReceivedProps = {
  response_time_ms: number
  source_count: number
  has_sources: boolean
  class_id?: string
  session_id?: string
}

// Document Events

export type DocumentUploadedProps = {
  class_id: string
  file_type: string
  file_size_bytes: number
  chunk_count?: number
}

export type DocumentRemovedProps = {
  class_id: string
  document_id: string
}

// Onboarding Events

export type OnboardingStartedProps = Record<string, never>

export type OnboardingStepViewedProps = {
  step_number: number
  step_name: string
}

export type OnboardingCompletedProps = {
  total_time_ms: number
  steps_completed: number
}

// Page Events

export type PageLeaveProps = {
  page_path: string
  time_on_page_ms: number
  scroll_depth_percent?: number
  interactions_count?: number
  last_action?: string
}

// ============================================================================
// Union Type for All Event Properties
// ============================================================================

export type EventProperties =
  | TranscriptionStartedProps
  | TranscriptionStoppedProps
  | TranscriptionExportedProps
  | ManualNoteCreatedProps
  | ClassCreatedProps
  | ClassUpdatedProps
  | ClassDeletedProps
  | ClassArchivedProps
  | ClassRestoredProps
  | AIQuestionAskedProps
  | AIAnswerReceivedProps
  | DocumentUploadedProps
  | DocumentRemovedProps
  | OnboardingStartedProps
  | OnboardingStepViewedProps
  | OnboardingCompletedProps
  | PageLeaveProps
