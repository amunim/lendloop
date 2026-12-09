// Loans and listings as the UI shows them: one wording and one chip colour for each state, on every page.
import { todayUtc } from "@/convex/lib/dates";
import { dayRange } from "./dates";

export type LoanView = {
  _id: string; toolId?: string; borrowerId?: string; returnedAt?: number; toolName: string; startDate: string; endDate: string; status: string; requestedAt: number;
  ownerName: string; borrowerName: string; toolDescription?: string;
  steps?: { status: string; at: number; note?: string }[];
  activity: { kind: string; status: string; detail?: string; at: number }[];
};

// Overdue is not stored: an approved loan whose end date is before today (UTC), as on the server.
export function loanState(l: Pick<LoanView, "status" | "endDate">): [string, string] {
  if (l.status === "approved") {
    const today = todayUtc();
    if (l.endDate < today) return ["Overdue", "bad"];
    if (l.endDate === today) return ["Due today", "you"];
    return ["Approved", "accent"];
  }
  return ({
    requested: ["Requested", "hl"], returned: ["Returned", "done"],
    declined: ["Declined", "bad"], cancelled: ["Cancelled", "done"], expired: ["Expired", "done"],
  } as Record<string, [string, string]>)[l.status] ?? [l.status, ""];
}

/** One wording for a listing's availability, on every page: what it is doing now, with its dates. */
export function avail(t: { availability: string; booked?: { start: string; end: string }[] }): [string, string] {
  const today = todayUtc();
  const out = t.booked?.find((r) => r.start <= today);
  const next = t.booked?.find((r) => r.start > today);
  if (t.availability === "on_loan") return out && out.end < today ? ["Overdue", "bad"] : [out ? `Out until ${dayRange(out.end, out.end)}` : "On loan", "you"];
  if (t.availability === "reserved") return [next ? `Booked ${dayRange(next.start, next.end)}` : "Booked", "hl"];
  return ["On the shelf", "accent"];
}

export type Range = { start: string; end: string };
export const overlapsAny = (a: string, b: string, ranges: Range[]) => ranges.some((r) => a <= r.end && r.start <= b);
