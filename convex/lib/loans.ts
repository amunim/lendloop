import { ConvexError } from "convex/values";
import type { QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import type { LoanStatus } from "./constants";
import { rangesOverlap, todayUtc } from "./dates";

/** Statuses a loan can still leave; everything else is final. */
export const OPEN_STATUSES = ["requested", "approved"] as const satisfies readonly LoanStatus[];

export function toolLoans(ctx: QueryCtx, toolId: Id<"tools">, status: LoanStatus) {
  return ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", status))
    .collect();
}

/** The last day an approved loan holds the tool: its end date, or open-ended while it is overdue (not back yet). */
export function heldUntil(loan: Doc<"loans">) {
  return loan.endDate < todayUtc() ? "9999-12-31" : loan.endDate;
}

/** Checked at request time and again at approval: two overlapping requests can't both win. */
export async function assertNoApprovedOverlap(
  ctx: QueryCtx,
  toolId: Id<"tools">,
  start: string,
  end: string,
  exceptId?: Id<"loans">,
) {
  const approved = await toolLoans(ctx, toolId, "approved");
  const clash = approved.find((l) => l._id !== exceptId && rangesOverlap(start, end, l.startDate, heldUntil(l)));
  if (clash)
    throw new ConvexError(clash.endDate < todayUtc()
      ? "This tool is overdue and hasn't come back yet. Try again once it's returned."
      : "Those dates overlap an approved loan.");
}

/** Open loans in full plus the most recent closed ones, newest first. */
export function openPlusRecent(open: Doc<"loans">[][], recent: Doc<"loans">[]) {
  const byId = new Map<Id<"loans">, Doc<"loans">>();
  for (const l of [...open.flat(), ...recent]) byId.set(l._id, l);
  return [...byId.values()].sort((a, b) => b._creationTime - a._creationTime);
}
