/**
 * feedbackFormatter.test.ts
 *
 * Unit tests for the centralized feedback formatter utility.
 * Run with:  npx vitest run utils/feedbackFormatter.test.ts
 */

import { describe, it, expect } from 'vitest';
import {
  normalizeFeedback,
  formatFeedbackLabel,
  feedbackIcon,
  feedbackColorClass,
} from './feedbackFormatter';

// ─────────────────────────────────────────────
// normalizeFeedback
// ─────────────────────────────────────────────
describe('normalizeFeedback', () => {
  // Nullish inputs
  it('returns null for null', () => expect(normalizeFeedback(null)).toBeNull());
  it('returns null for undefined', () => expect(normalizeFeedback(undefined)).toBeNull());

  // Numeric API encoding
  it('returns "Positive" for numeric 1', () => expect(normalizeFeedback(1)).toBe('Positive'));
  it('returns "Negative" for numeric 0', () => expect(normalizeFeedback(0)).toBe('Negative'));

  // String representations of numeric encoding
  it('returns "Positive" for string "positive"', () => expect(normalizeFeedback('positive')).toBe('Positive'));
  it('returns "Positive" for string "Positive"', () => expect(normalizeFeedback('Positive')).toBe('Positive'));
  it('returns "Negative" for string "negative"', () => expect(normalizeFeedback('negative')).toBe('Negative'));
  it('returns "Negative" for string "Negative"', () => expect(normalizeFeedback('Negative')).toBe('Negative'));

  // Empty / placeholder values → null
  it('returns null for empty string ""', () => expect(normalizeFeedback('')).toBeNull());
  it('returns null for whitespace " "', () => expect(normalizeFeedback(' ')).toBeNull());
  it('returns null for dash "-"', () => expect(normalizeFeedback('-')).toBeNull());
  it('returns null for string "None"', () => expect(normalizeFeedback('None')).toBeNull());
  it('returns null for string "none"', () => expect(normalizeFeedback('none')).toBeNull());
  it('returns null for string "null"', () => expect(normalizeFeedback('null')).toBeNull());
  it('returns null for string "undefined"', () => expect(normalizeFeedback('undefined')).toBeNull());
  it('returns null for string "neutral"', () => expect(normalizeFeedback('neutral')).toBeNull());

  // Unknown strings → null (never display raw values)
  it('returns null for unknown string "foo"', () => expect(normalizeFeedback('foo')).toBeNull());
  it('returns null for numeric -1', () => expect(normalizeFeedback(-1 as any)).toBeNull());
});

// ─────────────────────────────────────────────
// formatFeedbackLabel – this is the primary display helper
// ─────────────────────────────────────────────
describe('formatFeedbackLabel', () => {
  // All "empty" states must produce exactly "-" (never "- -", "None", etc.)
  it('returns "-" for null', () => expect(formatFeedbackLabel(null)).toBe('-'));
  it('returns "-" for undefined', () => expect(formatFeedbackLabel(undefined)).toBe('-'));
  it('returns "-" for empty string', () => expect(formatFeedbackLabel('')).toBe('-'));
  it('returns "-" for whitespace', () => expect(formatFeedbackLabel(' ')).toBe('-'));
  it('returns "-" for "-"', () => expect(formatFeedbackLabel('-')).toBe('-'));
  it('returns "-" for "None"', () => expect(formatFeedbackLabel('None')).toBe('-'));
  it('returns "-" for "null"', () => expect(formatFeedbackLabel('null')).toBe('-'));
  it('returns "-" for "undefined"', () => expect(formatFeedbackLabel('undefined')).toBe('-'));
  it('returns "-" for "neutral"', () => expect(formatFeedbackLabel('neutral')).toBe('-'));

  // Real feedback values must pass through intact
  it('returns "Positive" for numeric 1', () => expect(formatFeedbackLabel(1)).toBe('Positive'));
  it('returns "Negative" for numeric 0', () => expect(formatFeedbackLabel(0)).toBe('Negative'));
  it('returns "Positive" for string "positive"', () => expect(formatFeedbackLabel('positive')).toBe('Positive'));
  it('returns "Negative" for string "negative"', () => expect(formatFeedbackLabel('negative')).toBe('Negative'));

  // Regression: must never produce compound placeholders
  it('does NOT produce "- -"', () => expect(formatFeedbackLabel(null)).not.toBe('- -'));
  it('does NOT produce "None"', () => expect(formatFeedbackLabel(null)).not.toBe('None'));
  it('does NOT produce "null"', () => expect(formatFeedbackLabel(null)).not.toBe('null'));
  it('does NOT produce "undefined"', () => expect(formatFeedbackLabel(undefined)).not.toBe('undefined'));
});

// ─────────────────────────────────────────────
// feedbackIcon
// ─────────────────────────────────────────────
describe('feedbackIcon', () => {
  it('returns "thumb_up" for positive', () => expect(feedbackIcon(1)).toBe('thumb_up'));
  it('returns "thumb_down" for negative', () => expect(feedbackIcon(0)).toBe('thumb_down'));
  it('returns null for no feedback', () => expect(feedbackIcon(null)).toBeNull());
  it('returns null for "none"', () => expect(feedbackIcon('none')).toBeNull());
  it('returns null for "neutral"', () => expect(feedbackIcon('neutral')).toBeNull());
});

// ─────────────────────────────────────────────
// feedbackColorClass
// ─────────────────────────────────────────────
describe('feedbackColorClass', () => {
  it('returns emerald class for positive', () => expect(feedbackColorClass(1)).toBe('text-emerald-500'));
  it('returns red class for negative', () => expect(feedbackColorClass(0)).toBe('text-red-500'));
  it('returns slate-300 for no feedback', () => expect(feedbackColorClass(null)).toBe('text-slate-300'));
  it('returns slate-300 for "none"', () => expect(feedbackColorClass('none')).toBe('text-slate-300'));
});
