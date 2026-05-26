/**
 * feedbackFormatter.ts
 *
 * Centralized utility for formatting raw feedback values from the API into
 * a safe, display-ready label for the Dashboard detail popup (and any other
 * consumer).
 *
 * Root cause context (Bug – QA Reopened 26/5):
 *   The modal rendered the Material-Symbol icon "remove" (which looks like "−")
 *   next to the text "-", producing the visual "- -" the user reported.
 *   This was because the "neutral" branch in the mapping triggered both:
 *     • icon  → "remove"   (renders as a minus glyph)
 *     • label → "-"        (hard-coded fallback character)
 *   Fix: use a single, canonical feedback label ("Positive" | "Negative" | null)
 *   so the rendering layer can make one clear decision.
 */

/** The set of string values that are treated as "no feedback given". */
const EMPTY_FEEDBACK_VALUES = new Set([
  "",
  "-",
  "none",
  "null",
  "undefined",
  "neutral",
]);

/**
 * Maps an API feedback value to a canonical display label.
 *
 * @param value - Raw value from the API or internal state.
 * @returns "Positive" | "Negative" | null
 *          null means "no feedback" — the caller renders a single "-" placeholder.
 */
export function normalizeFeedback(
  value: string | number | null | undefined
): "Positive" | "Negative" | null {
  if (value === null || value === undefined) return null;

  // Numeric encoding used by the backend API
  if (value === 1) return "Positive";
  if (value === 0) return "Negative";

  const cleaned = String(value).trim().toLowerCase();
  if (EMPTY_FEEDBACK_VALUES.has(cleaned)) return null;
  if (cleaned === "positive") return "Positive";
  if (cleaned === "negative") return "Negative";

  // Any other unknown string is treated as missing feedback
  return null;
}

/**
 * Returns the display text for a feedback label.
 * Always returns exactly "-" when there is no feedback — never "None",
 * "null", "undefined", or compound strings like "- -".
 *
 * @param value - Raw value from the API or internal state.
 * @returns Human-readable label: "Positive" | "Negative" | "-"
 */
export function formatFeedbackLabel(
  value: string | number | null | undefined
): string {
  const normalized = normalizeFeedback(value);
  if (normalized === null) return "-";
  return normalized;
}

/**
 * Returns the Material Symbols icon name for a feedback value.
 *
 * @param value - Raw value from the API or internal state.
 * @returns "thumb_up" | "thumb_down" | null
 *          null means no feedback — caller should render nothing or a neutral indicator.
 */
export function feedbackIcon(
  value: string | number | null | undefined
): "thumb_up" | "thumb_down" | null {
  const normalized = normalizeFeedback(value);
  if (normalized === "Positive") return "thumb_up";
  if (normalized === "Negative") return "thumb_down";
  return null;
}

/**
 * Returns the Tailwind colour class for a feedback value.
 *
 * @param value - Raw value from the API or internal state.
 */
export function feedbackColorClass(
  value: string | number | null | undefined
): string {
  const normalized = normalizeFeedback(value);
  if (normalized === "Positive") return "text-emerald-500";
  if (normalized === "Negative") return "text-red-500";
  return "text-slate-300";
}
