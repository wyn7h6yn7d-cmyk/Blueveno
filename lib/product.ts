/**
 * Blueveno product positioning — single source for marketing copy and metadata.
 */
export const PRODUCT_NAME = "Blueveno";

export const PRODUCT_TAGLINE = "Turn trade data into clarity";

export const PRODUCT_DESCRIPTION =
  "A private trading journal and performance analytics workspace: log each trading day, track multiple accounts, and review your P&L, sessions and discipline without the noise.";

/** Core capabilities surfaced across marketing and the app shell (modular / gating-ready). */
export const PRODUCT_CAPABILITIES = [
  { id: "journal", label: "Fast daily journaling", detail: "Log a trading day in seconds, with session, setup and discipline tags." },
  { id: "analytics", label: "Performance analytics", detail: "Expectancy, distributions, regime slices." },
  { id: "tagging", label: "Setup & strategy tags", detail: "Taxonomy across journal, analytics, review." },
  { id: "charts", label: "Linked charts", detail: "Attach a chart link to every entry for later review." },
  { id: "recaps", label: "Session recaps", detail: "Structured summaries for desk or coach." },
  { id: "rules", label: "Rule violations", detail: "Desk constraints beside P&L." },
  { id: "accounts", label: "Account tracking", detail: "Risk and buffers in operational view." },
  { id: "premium", label: "Premium tiers", detail: "Stripe-ready plans and feature gates." },
] as const;
