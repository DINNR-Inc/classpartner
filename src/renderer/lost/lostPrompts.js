// src/renderer/lost/lostPrompts.js
// Lost Recap prompt building
// Extracted from renderer.js lines 1618-1672

import { lostState, LOST_LIMITS } from '../core/state.js';
import { formatClock } from '../utils/timeFormatter.js';

/**
 * Build prompts for Lost Recap AI request
 * @param {Object} marker - Lost marker object
 * @param {string} excerpt - Transcript excerpt
 * @param {Object} contextInfo - Context information
 * @param {number} windowMinutes - Window duration in minutes
 * @returns {Object} System and user prompts
 */
export function buildLostPrompts(marker, excerpt, contextInfo, windowMinutes) {
  const classes = lostState.classes || {};
  const classInfo = marker.classId ? classes[marker.classId] : null;
  const courseLabel = classInfo?.code || classInfo?.name || 'Live class';
  const topicGuess = classInfo?.name || 'Current lecture';
  const flaggedAt = formatClock(marker.markerMs);

  const snippetBlock = (contextInfo.classSnippets || []).slice(0, LOST_LIMITS.contextSnippetLimit);
  const globalSnippetBlock = (contextInfo.globalSnippets || []).slice(0, 2);

  const systemPrompt =
    'You are a patient tutor. Explain concepts clearly in short steps, define jargon, ' +
    'and match an 8th–10th grade reading level unless technical precision is essential. ' +
    'Never include content that occurs after the flagged timestamp.';

  const userPrompt = [
    `Context: Course "${courseLabel}", Topic "${topicGuess}".`,
    `Student flagged confusion at ${flaggedAt}. Summarize the last ${windowMinutes} minute(s) up to this time only; never reference future content.`,
    '',
    'Transcript excerpt (chronological):',
    excerpt,
    '',
    'Course guidelines:',
    contextInfo.globalGuidelines || 'None provided.',
    contextInfo.classGuidelines ? `\nClass-specific guidance:\n${contextInfo.classGuidelines}` : '',
    '',
    'Class reference snippets:',
    snippetBlock.length ? snippetBlock.map((text, idx) => `${idx + 1}. ${text}`).join('\n') : 'None.',
    '',
    'Global reference snippets:',
    globalSnippetBlock.length
      ? globalSnippetBlock.map((text, idx) => `${idx + 1}. ${text}`).join('\n')
      : 'None.',
    '',
    'Deliverables (respond ONLY in JSON matching this schema):',
    `{
  "summary": ["Plain-language recap bullet (3-6 total)"],
  "prerequisites": ["Concepts to review, reference earlier timestamps if possible"],
  "steps": ["Step-by-step explanation of the idea"],
  "workedExample": {
    "title": "Short title",
    "steps": ["step 1", "step 2"],
    "answer": "final answer or takeaway"
  },
  "selfCheck": [
    { "question": "short question", "answer": "short folded answer" }
  ]
}`,
    '',
    'If math/code is involved, use LaTeX or monospace formatting inline. ' +
      'Keep answers concise and grounded strictly in the provided excerpt.',
  ].join('\n');

  return { systemPrompt, userPrompt };
}
