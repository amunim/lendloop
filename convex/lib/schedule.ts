import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { internal } from "../_generated/api";
import type { LoanStatus } from "./constants";

export type Recipient = "owner" | "borrower";

/**
 * Queue a signed webhook to n8n. Runs in the same transaction as the status
 * change: if the mutation rolls back, nothing is sent (no phantom events).
 * Delivery itself happens in notify.dispatch (an action) with retries.
 */
export async function scheduleNotify(
  ctx: MutationCtx,
  loanId: Id<"loans">,
  status: LoanStatus,
  recipient: Recipient,
) {
  await ctx.scheduler.runAfter(0, internal.notify.dispatch, {
    loanId,
    status,
    recipient,
    attempt: 0,
  });
}
