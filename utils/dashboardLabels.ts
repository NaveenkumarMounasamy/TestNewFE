/**
 * dashboardLabels.ts
 *
 * Single source of truth for all visible UI label strings used in the
 * Dashboard module — table column headers, popup/modal field names,
 * tooltips, and any future export or download views.
 *
 * RULE: Never hardcode these strings in JSX. Always reference this object.
 * This ensures terminology stays consistent if a label is ever renamed —
 * change it here and every consumer updates automatically.
 *
 * QA Bug (26/5) context:
 *   The modal showed "AI Response" while the table column showed "Response".
 *   Root cause: two independent hardcoded strings with no shared reference.
 *   Fix: both consumers now import DASHBOARD_LABELS.RESPONSE.
 */

export const DASHBOARD_LABELS = {
  // ── Log detail columns / popup fields ──────────────────────────────────
  USER_NAME:  "User Name",
  QUESTION:   "Question",
  RESPONSE:   "Response",   // ← canonical label; was "AI Response" in the popup (bug)
  ACCURACY:   "Accuracy",
  CONFIDENCE: "Confidence",
  SOURCE:     "Source",
  FEEDBACK:   "Feedback",

  // ── Accuracy Distribution section ───────────────────────────────────────
  ACCURACY_DISTRIBUTION: "Accuracy Distribution",

  // ── Knowledge Gaps section ──────────────────────────────────────────────
  KNOWLEDGE_GAPS: "Knowledge Gaps (Top 10 No KB Response Tags)",

  // ── Tag Intelligence grid ───────────────────────────────────────────────
  TAG_INTELLIGENCE: "Tag Intelligence & Accuracy Distribution",
  TAG_NAME:         "Tag Name",
  TOTAL_QUERIES:    "Total Queries",
  DISTRIBUTION:     "Distribution",
  TOP_SOURCE:       "Top Source",
  STATUS:           "Status",
} as const;

/** Derive a union of all label values for type-safe consumer code. */
export type DashboardLabel = typeof DASHBOARD_LABELS[keyof typeof DASHBOARD_LABELS];
