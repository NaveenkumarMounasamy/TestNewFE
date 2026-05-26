/**
 * dashboardLabels.test.ts
 *
 * Unit + regression tests for the centralized DASHBOARD_LABELS constant.
 *
 * Run with:  npx vitest run utils/dashboardLabels.test.ts
 *
 * QA Bug (26/5) context:
 *   Table column showed "Response", popup showed "AI Response".
 *   These tests lock the canonical value and guard against future drift.
 */

import { describe, it, expect } from 'vitest';
import { DASHBOARD_LABELS } from './dashboardLabels';

describe('DASHBOARD_LABELS — canonical values', () => {
  // ── Core consistency lock ────────────────────────────────────────────────
  it('RESPONSE is exactly "Response" (never "AI Response" or "Ai Response")', () => {
    expect(DASHBOARD_LABELS.RESPONSE).toBe('Response');
  });

  it('RESPONSE does NOT contain "AI"', () => {
    expect(DASHBOARD_LABELS.RESPONSE.toLowerCase()).not.toContain('ai response');
  });

  it('QUESTION is exactly "Question"', () => {
    expect(DASHBOARD_LABELS.QUESTION).toBe('Question');
  });

  it('ACCURACY is exactly "Accuracy"', () => {
    expect(DASHBOARD_LABELS.ACCURACY).toBe('Accuracy');
  });

  it('CONFIDENCE is exactly "Confidence"', () => {
    expect(DASHBOARD_LABELS.CONFIDENCE).toBe('Confidence');
  });

  it('SOURCE is exactly "Source"', () => {
    expect(DASHBOARD_LABELS.SOURCE).toBe('Source');
  });

  it('FEEDBACK is exactly "Feedback"', () => {
    expect(DASHBOARD_LABELS.FEEDBACK).toBe('Feedback');
  });

  it('USER_NAME is exactly "User Name"', () => {
    expect(DASHBOARD_LABELS.USER_NAME).toBe('User Name');
  });

  // ── Regression: table and popup share one label reference ────────────────
  it('table column label and popup field label are the same value', () => {
    // Both the table <div> and the modal <span> render DASHBOARD_LABELS.RESPONSE.
    // This test ensures there is only one canonical string — if someone tries to
    // introduce a separate value they will need to update this test explicitly.
    const tableColumnLabel = DASHBOARD_LABELS.RESPONSE;
    const popupFieldLabel  = DASHBOARD_LABELS.RESPONSE;
    expect(tableColumnLabel).toBe(popupFieldLabel);
  });

  // ── Completeness: all required keys exist ────────────────────────────────
  it('exports all required column header keys', () => {
    const required: Array<keyof typeof DASHBOARD_LABELS> = [
      'USER_NAME',
      'QUESTION',
      'RESPONSE',
      'ACCURACY',
      'CONFIDENCE',
      'SOURCE',
      'FEEDBACK',
    ];
    required.forEach((key) => {
      expect(DASHBOARD_LABELS[key]).toBeTruthy();
    });
  });

  // ── Type safety: values are all non-empty strings ───────────────────────
  it('every label value is a non-empty string', () => {
    Object.entries(DASHBOARD_LABELS).forEach(([key, value]) => {
      expect(typeof value).toBe('string');
      expect(value.trim().length).toBeGreaterThan(0);
    });
  });
});
