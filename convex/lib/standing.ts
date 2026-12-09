import { daysBetween } from "./dates";

// How a borrower has treated one owner's tools. Shared by the ties table (server) and the Borrowers page.
export type OutcomeKind = "early" | "on-time" | "late" | "overdue" | "out" | "booked" | "asked";
type LoanLike = { status: string; startDate: string; endDate: string; returnedAt?: number };

/** How one loan went, judged by the day it came back against the day it was due; declined, cancelled and expired say nothing. */
export function outcomeOf(l: LoanLike, today: string): { k: OutcomeKind; days: number } | null {
  if (l.status === "returned" && l.returnedAt) {
    const d = daysBetween(l.endDate, new Date(l.returnedAt).toISOString().slice(0, 10));
    return d < 0 ? { k: "early", days: -d } : d > 0 ? { k: "late", days: d } : { k: "on-time", days: 0 };
  }
  if (l.status === "approved") {
    if (l.endDate < today) return { k: "overdue", days: daysBetween(l.endDate, today) };
    return { k: l.startDate <= today ? "out" : "booked", days: 0 };
  }
  return l.status === "requested" ? { k: "asked", days: 0 } : null;
}

export type Tally = { loans: number; early: number; onTime: number; late: number; overdue: number; daysLate: number; asked: number };
export function tally(rows: { k: OutcomeKind; days: number }[]): Tally {
  const n = (k: OutcomeKind) => rows.filter((r) => r.k === k).length;
  return { loans: rows.length - n("asked"), early: n("early"), onTime: n("on-time"), late: n("late"), overdue: n("overdue"), asked: n("asked"),
    daysLate: rows.reduce((t, r) => t + (r.k === "late" || r.k === "overdue" ? r.days : 0), 0) };
}

export const STANDINGS = ["Has one overdue", "Often late", "Mostly on time", "Reliable", "New"] as const;
/** One word on whether to lend again: only finished (or overdue) loans count. */
export function trust(t: Tally): { label: (typeof STANDINGS)[number]; kind: string; pct?: number } {
  const done = t.early + t.onTime + t.late + t.overdue;
  const pct = done ? Math.round(((t.early + t.onTime) / done) * 100) : undefined;
  if (t.overdue) return { label: "Has one overdue", kind: "bad", pct };
  if (!done) return { label: "New", kind: "plain" };
  return pct! >= 90 ? { label: "Reliable", kind: "accent", pct } : pct! >= 60 ? { label: "Mostly on time", kind: "hl", pct } : { label: "Often late", kind: "bad", pct };
}
