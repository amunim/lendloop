import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { outcomeOf, tally, type OutcomeKind } from "@/convex/lib/standing";
import { plural } from "@/lib/format";
import { shortDate } from "@/lib/dates";

export type Borrower = FunctionReturnType<typeof api.borrowers.list>["page"][number];
type Loan = FunctionReturnType<typeof api.borrowers.detail>[number];
export type Outcome = { k: OutcomeKind; days: number; text: string };
export type HistoryRow = { loan: Loan; outcome: Outcome };

/** How one loan went (the server's rule, convex/lib/standing), in words. */
function describe(loan: Loan, today: string): Outcome | null {
  const o = outcomeOf(loan, today);
  if (!o) return null;
  const text = {
    early: `Back ${plural(o.days, "day")} early`,
    late: `Back ${plural(o.days, "day")} late`,
    "on-time": "Back on time",
    overdue: `${plural(o.days, "day")} overdue`,
    out: `Out until ${shortDate(loan.endDate)}`,
    booked: "Booked",
    asked: "Asked, waiting for you",
  }[o.k];
  return { ...o, text };
}

/** A borrower's loans with how each went, newest first. */
export function history(loans: Loan[], today: string): HistoryRow[] {
  return loans
    .flatMap((loan) => { const outcome = describe(loan, today); return outcome ? [{ loan, outcome }] : []; })
    .sort((a, b) => b.loan.startDate.localeCompare(a.loan.startDate));
}

/** Loans, early, on time, late: for a set of rows (one tool's, say). */
export const tallyRows = (rows: HistoryRow[]) => tally(rows.map((r) => r.outcome));
