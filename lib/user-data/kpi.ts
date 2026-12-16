import type { JournalRow } from "@/lib/user-data/types";

/**
 * Parse journal P&L cell: plain number, optional R suffix (legacy), optional currency symbols.
 * Values are treated as monetary amounts in the user's chosen display currency.
 *
 * Accepts both decimal separators. Rules:
 * - both "," and "." present → the last one is the decimal separator, the other groups thousands
 *   ("1,234.50" and "1.234,50" → 1234.5)
 * - repeated separator ("1,234,567" / "1.234.567") → thousands grouping
 * - a single "," or "." → decimal separator ("100,80" / "100.80" → 100.8). Comma was the only
 *   accepted decimal separator historically, so existing rows keep their meaning.
 * - apostrophe / thin-space grouping ("1'234", "1 234") is ignored
 */
export function parsePnlAmount(raw: string): number | null {
  let cleaned = String(raw ?? "")
    .trim()
    .replace(/[Rr]\s*$/u, "")
    .replace(/[$€£¥₹]/g, "")
    .replace(/[−–]/g, "-")
    .replace(/[\s\u00a0\u202f']/g, "");
  if (!cleaned) return null;

  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");
  if (lastComma !== -1 && lastDot !== -1) {
    const decimal = lastComma > lastDot ? "," : ".";
    const group = decimal === "," ? "." : ",";
    cleaned = cleaned.split(group).join("");
    if (cleaned.indexOf(decimal) !== cleaned.lastIndexOf(decimal)) return null;
    cleaned = cleaned.replace(decimal, ".");
  } else {
    const sep = lastComma !== -1 ? "," : lastDot !== -1 ? "." : null;
    if (sep) {
      const count = cleaned.split(sep).length - 1;
      if (count > 1) {
        if (!new RegExp(`^[+-]?\\d{1,3}(\\${sep}\\d{3})+$`).test(cleaned)) return null;
        cleaned = cleaned.split(sep).join("");
      } else {
        cleaned = cleaned.replace(sep, ".");
      }
    }
  }

  if (!/^[+-]?\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

export const PNL_FORMAT_ERROR = "Enter P&L as a number, e.g. 120,80 or -40.5.";

/**
 * Canonical storage form for a P&L input: comma decimal, explicit sign for gains is dropped,
 * no grouping (e.g. "+1.234,5" → "1234,5", "-45.25" → "-45,25"). Returns null when unparseable.
 */
export function normalizePnlInput(raw: string): string | null {
  const n = parsePnlAmount(raw);
  if (n === null) return null;
  return String(n).replace(".", ",");
}

/**
 * Win rate from journal rows with parseable P&amp;L: winning / (winning + losing).
 * Breakeven (0) and non-numeric cells are excluded from the denominator.
 */
export function tradeWinRatePercent(rows: Iterable<{ r: string }>): number | null {
  let wins = 0;
  let losses = 0;
  for (const row of rows) {
    const pnl = parsePnlAmount(row.r);
    if (pnl === null) continue;
    if (pnl > 0) wins += 1;
    else if (pnl < 0) losses += 1;
  }
  const denom = wins + losses;
  return denom > 0 ? Math.round((wins / denom) * 100) : null;
}

/** @deprecated Use parsePnlAmount — kept for existing imports */
export function parseR(raw: string): number | null {
  return parsePnlAmount(raw);
}

export type KpiSnapshot = {
  netR: string;
  netRDelta: string;
  netRTone: "positive" | "negative" | "neutral";
  expectancy: string;
  expectancyDelta: string;
  expectancyTone: "positive" | "negative" | "neutral";
  winRate: string;
  winRateDelta: string;
  winRateTone: "positive" | "negative" | "neutral";
  maxDd: string;
  maxDdDelta: string;
  maxDdTone: "positive" | "negative" | "neutral";
};

const empty: KpiSnapshot = {
  netR: "—",
  netRDelta: "Add trades from the form below",
  netRTone: "neutral",
  expectancy: "—",
  expectancyDelta: "Per trade",
  expectancyTone: "neutral",
  winRate: "—",
  winRateDelta: "Winning vs total fills",
  winRateTone: "neutral",
  maxDd: "—",
  maxDdDelta: "From your P&L series",
  maxDdTone: "neutral",
};

function fmtSigned(n: number, digits = 1): string {
  const sign = n > 0 ? "+" : n < 0 ? "−" : "";
  const abs = Math.abs(n);
  return `${sign}${abs.toFixed(digits)}`;
}

export function computeKpis(journal: JournalRow[]): KpiSnapshot {
  const chronological = [...journal].reverse();
  const rs = chronological.map((j) => parsePnlAmount(j.r)).filter((n): n is number => n !== null);
  if (rs.length === 0) return empty;

  const net = rs.reduce((a, b) => a + b, 0);
  const exp = net / rs.length;
  const wins = rs.filter((r) => r > 0).length;
  const losses = rs.filter((r) => r < 0).length;
  const directional = wins + losses;
  const winPct = directional > 0 ? Math.round((wins / directional) * 100) : 0;

  let cum = 0;
  let peak = 0;
  let maxDd = 0;
  for (const r of rs) {
    cum += r;
    if (cum > peak) peak = cum;
    const dd = cum - peak;
    if (dd < maxDd) maxDd = dd;
  }

  return {
    netR: fmtSigned(net),
    netRDelta: `${rs.length} tagged fills`,
    netRTone: net > 0 ? "positive" : net < 0 ? "negative" : "neutral",
    expectancy: fmtSigned(exp, 2),
    expectancyDelta: "Per trade",
    expectancyTone: exp > 0 ? "positive" : exp < 0 ? "negative" : "neutral",
    winRate: `${winPct}%`,
    winRateDelta:
      directional > 0 ? `${wins}W · ${losses}L (${rs.length} with P&L)` : `${rs.length} fill${rs.length === 1 ? "" : "s"}, no wins or losses`,
    winRateTone: winPct >= 50 ? "positive" : "neutral",
    maxDd: fmtSigned(maxDd, 1),
    maxDdDelta: "Worst drawdown vs peak",
    maxDdTone: maxDd < 0 ? "negative" : "neutral",
  };
}

/** Cumulative equity points (oldest → newest), including start 0 */
export function cumulativeSeries(journal: JournalRow[]): number[] {
  const chronological = [...journal].reverse();
  let cum = 0;
  const out: number[] = [0];
  for (const j of chronological) {
    const p = parsePnlAmount(j.r);
    if (p === null) continue;
    cum += p;
    out.push(cum);
  }
  return out;
}
