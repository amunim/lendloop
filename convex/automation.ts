import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { internalMutation, internalQuery, query } from "./_generated/server";
import { bump, count } from "./lib/counters";
import { firstName, getViewer, requireAdmin } from "./lib/auth";
import { daysBetween, todayUtc } from "./lib/dates";
import { loanStatusV } from "./lib/constants";
import type { Doc, Id } from "./_generated/dataModel";

/**
 * Builds the webhook body for n8n. Data minimisation: only what the workflow
 * needs to notify one person. No description, no ids of other users, no
 * email of the counterpart.
 */
export const buildPayload = internalQuery({
  args: {
    loanId: v.id("loans"),
    status: loanStatusV,
    recipient: v.union(v.literal("owner"), v.literal("borrower")),
  },
  handler: async (ctx, { loanId, status, recipient }) => {
    const loan = await ctx.db.get(loanId);
    if (!loan) return null;
    const to = await ctx.db.get(recipient === "owner" ? loan.ownerId : loan.borrowerId);
    const other = await ctx.db.get(recipient === "owner" ? loan.borrowerId : loan.ownerId);
    if (!to || !to.email) return null;
    return {
      // Natural idempotency key: a loan reaches each status at most once.
      eventId: `${loanId}:${status}:${recipient}`,
      event: `loan.${status}`,
      loanId,
      toolName: loan.toolName,
      startDate: loan.startDate,
      endDate: loan.endDate,
      recipient: { firstName: firstName(to.name), email: to.email },
      counterpartFirstName: firstName(other?.name ?? ""),
    };
  },
});

export const OVERDUE_PAGE = 50;

/**
 * One page of loans that are approved, not returned and past their end date, minus those already reminded today.
 * n8n walks the pages with the cursor; the index scan is stable while it does (reminders don't touch loans).
 * A page can be short after the reminded ones are dropped; isDone says when the scan is over.
 */
export const overdue = internalQuery({
  args: { cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, { cursor }) => {
    const today = todayUtc();
    const p = await ctx.db
      .query("loans")
      .withIndex("by_status_end", (q) => q.eq("status", "approved").lt("endDate", today))
      .paginate({ cursor, numItems: OVERDUE_PAGE });
    const loans = [];
    for (const loan of p.page) {
      const reminderKey = `reminder:${loan._id}:${today}`;
      const already = await ctx.db.query("automationEvents").withIndex("by_key", (q) => q.eq("idempotencyKey", reminderKey)).unique();
      if (already?.status === "sent") continue;
      const borrower = await ctx.db.get(loan.borrowerId);
      if (!borrower?.email) continue;
      loans.push({
        loanId: loan._id,
        reminderKey,
        toolName: loan.toolName,
        endDate: loan.endDate,
        daysOverdue: daysBetween(loan.endDate, today),
        borrower: { firstName: firstName(borrower.name), email: borrower.email },
      });
    }
    return { loans, continueCursor: p.continueCursor, isDone: p.isDone };
  },
});

// How long a claim holds before another run may take it again: longer than a send takes, short enough to recover
// from an n8n run that died between claiming and sending.
export const LEASE_MS = 60_000;

/**
 * Claim-before-send, the Convex version of SELECT ... FOR UPDATE SKIP LOCKED. Mutations are serializable, so two
 * n8n runs claiming the same key can't both win: one commits, the other is retried by Convex and sees the row.
 * Returns claimed: false when the message was already sent, or another run holds a live lease on it.
 */
export const claim = internalMutation({
  args: { idempotencyKey: v.string(), kind: v.union(v.literal("notification"), v.literal("reminder")), loanId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const key = checkKey(args.idempotencyKey);
    const now = Date.now();
    const row = await ctx.db.query("automationEvents").withIndex("by_key", (q) => q.eq("idempotencyKey", key)).unique();
    if (row) {
      if (row.status !== "pending" || now - (row.claimedAt ?? 0) < LEASE_MS) return { claimed: false, status: row.status };
      await ctx.db.patch(row._id, { claimedAt: now }); // the lease ran out: the run that held it died
      return { claimed: true, status: "pending" };
    }
    const loanId = args.loanId ? ctx.db.normalizeId("loans", args.loanId) : null;
    if (args.loanId && !loanId) throw new ConvexError("Unknown loanId.");
    await ctx.db.insert("automationEvents", { idempotencyKey: key, loanId: loanId ?? undefined, kind: args.kind, status: "pending", claimedAt: now });
    return { claimed: true, status: "pending" };
  },
});

function checkKey(key: string) {
  if (key.length < 8 || key.length > 200) throw new ConvexError("idempotencyKey must be 8-200 characters.");
  return key;
}

/**
 * Idempotent write-back. n8n (or Convex itself, for delivery failures) may
 * call this repeatedly with the same key: the second call is a no-op.
 */
export const eventArgs = {
  idempotencyKey: v.string(),
  loanId: v.optional(v.string()),
  kind: v.union(
    v.literal("notification"),
    v.literal("reminder"),
    v.literal("delivery_failed"),
    v.literal("workflow_error"),
  ),
  status: v.union(v.literal("sent"), v.literal("failed")),
  detail: v.optional(v.string()),
};

export const recordEvent = internalMutation({
  args: eventArgs,
  handler: async (ctx, args) => {
    const key = checkKey(args.idempotencyKey);
    const existing = await ctx.db.query("automationEvents").withIndex("by_key", (q) => q.eq("idempotencyKey", key)).unique();
    if (existing && existing.status !== "pending") return { duplicate: true };
    const detail = args.detail?.slice(0, 500);
    if (existing) await ctx.db.patch(existing._id, { status: args.status, detail, claimedAt: undefined }); // the claim is fulfilled
    else {
      const loanId = args.loanId ? ctx.db.normalizeId("loans", args.loanId) : null;
      if (args.loanId && !loanId) throw new ConvexError("Unknown loanId.");
      await ctx.db.insert("automationEvents", { idempotencyKey: key, loanId: loanId ?? undefined, kind: args.kind, status: args.status, detail });
    }
    if (args.status === "failed") await bump(ctx, "events:failed", 1);
    return { duplicate: false };
  },
});

const problemV = (e: Doc<"automationEvents">) => ({ id: e._id, kind: e.kind, status: e.status, detail: e.detail, at: e._creationTime, loanId: e.loanId });

/** Admin: one page of automation problems (failed deliveries, workflow errors), or a search over their detail. */
export const problems = query({
  args: { q: v.optional(v.string()), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { q, paginationOpts }) => {
    await requireAdmin(ctx);
    const words = q?.trim().slice(0, 80);
    const p = await (words
      ? ctx.db.query("automationEvents").withSearchIndex("search", (s) => s.search("detail", words).eq("status", "failed"))
      : ctx.db.query("automationEvents").withIndex("by_status", (r) => r.eq("status", "failed")).order("desc")
    ).paginate(paginationOpts);
    return { page: p.page.map(problemV), isDone: p.isDone, continueCursor: p.continueCursor, total: words ? null : await count(ctx, "events:failed") };
  },
});

/** Admin dashboard: the latest automation runs, delivered and failed, and how many have failed in all. */
export const recent = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const [sent, failed] = await Promise.all((["sent", "failed"] as const).map((s) =>
      ctx.db.query("automationEvents").withIndex("by_status", (r) => r.eq("status", s)).order("desc").take(6)));
    const runs = [...sent, ...failed].sort((a, b) => b._creationTime - a._creationTime).slice(0, 6).map(problemV);
    return { runs, failed: await count(ctx, "events:failed") };
  },
});

const FEED_LOANS = 60; // most recent loans on each side
const FEED_ITEMS = 50;
type Role = "owner" | "borrower";

/**
 * The viewer's notifications: every message LendLoop sent them about a loan, plus overdue reminders,
 * which the borrower gets and the owner sees went out. Read from the n8n write-backs, so it shows what
 * actually reached n8n, not what we meant to send. Keys say what each one was for:
 * notif:<loan>:<status>:<recipient> and reminder:<loan>:<YYYY-MM-DD>.
 */
export const feed = query({
  args: {},
  handler: async (ctx) => {
    const me = await getViewer(ctx);
    if (!me) return { items: [], seenAt: 0 };
    const sides: [Role, Doc<"loans">[]][] = [
      ["owner", await ctx.db.query("loans").withIndex("by_owner", (q) => q.eq("ownerId", me._id)).order("desc").take(FEED_LOANS)],
      ["borrower", await ctx.db.query("loans").withIndex("by_borrower", (q) => q.eq("borrowerId", me._id)).order("desc").take(FEED_LOANS)],
    ];
    const names = new Map<Id<"users">, string>();
    const nameOf = async (id: Id<"users">) => {
      if (!names.has(id)) names.set(id, firstName((await ctx.db.get(id))?.name ?? "A neighbour"));
      return names.get(id)!;
    };

    const items = [];
    for (const [role, loans] of sides) {
      for (const loan of loans) {
        const events = await ctx.db.query("automationEvents").withIndex("by_loan", (q) => q.eq("loanId", loan._id)).collect();
        for (const e of events) {
          if (e.status !== "sent" || e.detail?.includes("duplicate")) continue;
          const [prefix, , a, b] = e.idempotencyKey.split(":");
          let kind: string, reminderDay: string | undefined;
          if (e.kind === "notification" && prefix === "notif" && b === role) kind = a; // a message to me as this side
          else if (e.kind === "reminder" && prefix === "reminder") { kind = "reminder"; reminderDay = a; }
          else continue;
          items.push({
            id: e._id, at: e._creationTime, kind, role, loanId: loan._id, toolName: loan.toolName,
            other: await nameOf(role === "owner" ? loan.borrowerId : loan.ownerId),
            startDate: loan.startDate, endDate: loan.endDate,
            daysLate: reminderDay ? daysBetween(loan.endDate, reminderDay) : undefined,
          });
        }
      }
    }
    items.sort((x, y) => y.at - x.at);
    return { items: items.slice(0, FEED_ITEMS), seenAt: me.notificationsSeenAt ?? 0 };
  },
});
