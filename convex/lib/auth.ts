import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";

type Ctx = QueryCtx | MutationCtx;

export async function getViewer(ctx: Ctx): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return await ctx.db
    .query("users")
    .withIndex("by_token", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();
}

export async function requireViewer(ctx: Ctx): Promise<Doc<"users">> {
  const viewer = await getViewer(ctx);
  if (!viewer) throw new ConvexError("Please sign in.");
  return viewer;
}

export async function requireAdmin(ctx: Ctx): Promise<Doc<"users">> {
  const viewer = await requireViewer(ctx);
  if (viewer.role !== "admin") throw new ConvexError("Admins only.");
  return viewer;
}

/** The listing's owner. Editing is owner-only, even for admins: admins moderate, they don't edit. */
export async function requireToolOwner(ctx: Ctx, toolId: Id<"tools">, denied = "You can only change your own listings.") {
  const viewer = await requireViewer(ctx);
  const tool = await ctx.db.get(toolId);
  if (!tool) throw new ConvexError("Listing not found.");
  if (tool.ownerId !== viewer._id) throw new ConvexError(denied);
  return { viewer, tool };
}

/** The listing's owner or an admin (removing a listing). */
export async function requireToolOwnerOrAdmin(ctx: Ctx, toolId: Id<"tools">, denied = "You can only change your own listings.") {
  const viewer = await requireViewer(ctx);
  const tool = await ctx.db.get(toolId);
  if (!tool) throw new ConvexError("Listing not found.");
  if (tool.ownerId !== viewer._id && viewer.role !== "admin") throw new ConvexError(denied);
  return { viewer, tool };
}

/** The lender: owner of the borrowed tool (approve, decline, mark returned). */
export async function requireLoanLender(ctx: Ctx, loanId: Id<"loans">, denied = "Only the tool's owner can do that.") {
  return requireLoanSide(ctx, loanId, "ownerId", denied);
}

/** The borrower (cancel their own request). */
export async function requireLoanBorrower(ctx: Ctx, loanId: Id<"loans">, denied = "Only the borrower can do that.") {
  return requireLoanSide(ctx, loanId, "borrowerId", denied);
}

async function requireLoanSide(ctx: Ctx, loanId: Id<"loans">, side: "ownerId" | "borrowerId", denied: string) {
  const viewer = await requireViewer(ctx);
  const loan = await ctx.db.get(loanId);
  if (!loan) throw new ConvexError("Loan not found.");
  if (loan[side] !== viewer._id) throw new ConvexError(denied);
  return { viewer, loan };
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || "A neighbor";
}
