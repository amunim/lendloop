import { ConvexError } from "convex/values";
import type { MutationCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import type { LoanStatus } from "./constants";
import { bump } from "./counters";
import { refreshTie } from "./ties";

// Every loan insert and status change goes through here, so counters and Borrowers rows never drift.
const keys = (l: Pick<Doc<"loans">, "ownerId" | "borrowerId">, status?: string) =>
  [`owner:${l.ownerId}`, `borrower:${l.borrowerId}`, "all"].map((k) => (status ? `${k}:${status}` : k));

export const loanSearchText = (toolName: string, ownerName: string, borrowerName: string) => `${toolName} ${ownerName} ${borrowerName}`;

/** A note as stored: trimmed, at most 500 characters, absent when empty. */
export function cleanNote(note?: string) {
  const n = note?.trim();
  if (n && n.length > 500) throw new ConvexError("Keep the note under 500 characters.");
  return n || undefined;
}

export async function insertLoan(ctx: MutationCtx, loan: Omit<Doc<"loans">, "_id" | "_creationTime" | "searchText" | "steps">, note?: string) {
  const id = await ctx.db.insert("loans", { ...loan, steps: [{ status: loan.status, at: Date.now(), note: cleanNote(note) }], searchText: loanSearchText(loan.toolName, loan.ownerName ?? "", loan.borrowerName ?? "") });
  for (const k of [...keys(loan), ...keys(loan, loan.status)]) await bump(ctx, k, 1);
  await refreshTie(ctx, loan.ownerId, loan.borrowerId);
  return id;
}

export async function setLoanStatus(ctx: MutationCtx, loan: Doc<"loans">, to: LoanStatus, extra: { returnedAt?: number } = {}, note?: string) {
  const steps = [...(loan.steps ?? []), { status: to, at: extra.returnedAt ?? Date.now(), note: cleanNote(note) }];
  await ctx.db.patch(loan._id, { status: to, ...extra, steps });
  for (const k of keys(loan, loan.status)) await bump(ctx, k, -1);
  for (const k of keys(loan, to)) await bump(ctx, k, 1);
  await refreshTie(ctx, loan.ownerId, loan.borrowerId);
}

