import { ConvexError, v, type Infer } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { firstName, getViewer, requireAdmin, requireViewer } from "./lib/auth";
import { limit } from "./lib/limits";
import type { LoanStatus } from "./lib/constants";
import { rangesOverlap, todayUtc, validateRange } from "./lib/dates";
import { OPEN_STATUSES, assertNoApprovedOverlap, heldUntil, openPlusRecent, toolLoans } from "./lib/loans";
import { scheduleNotify, type Recipient } from "./lib/schedule";
import { syncTool } from "./lib/availability";
import { count } from "./lib/counters";
import { insertLoan, setLoanStatus } from "./lib/writes";

// Closed loans shown per list; open ones are always returned in full.
const RECENT_CLOSED = 50;

type People = Map<Id<"users">, Promise<Doc<"users"> | null>>;
// Each person is read once per query, however many of their loans are listed.
const person = (ctx: QueryCtx, people: People, id: Id<"users">) => {
  if (!people.has(id)) people.set(id, ctx.db.get(id));
  return people.get(id)!;
};
const detailed = (ctx: QueryCtx, loans: Doc<"loans">[], isAdmin: boolean) => {
  const people: People = new Map();
  return Promise.all(loans.map((l) => withDetails(ctx, l, isAdmin, people)));
};

async function withDetails(ctx: QueryCtx, loan: Doc<"loans">, isAdmin: boolean, people: People) {
  const [owner, borrower, events] = await Promise.all([
    loan.ownerName ?? person(ctx, people, loan.ownerId).then((u) => u?.name ?? ""),
    loan.borrowerName ?? person(ctx, people, loan.borrowerId).then((u) => u?.name ?? ""),
    ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", loan._id))
      .order("desc")
      .filter((q) => q.neq(q.field("status"), "pending")) // a claim in flight isn't activity yet
      .take(5),
  ]);
  return {
    _id: loan._id,
    toolId: loan.toolId,
    borrowerId: loan.borrowerId,
    toolName: loan.toolName,
    toolDescription: loan.toolDescription,
    returnedAt: loan.returnedAt,
    // older loans predate steps: their request time is the document's
    steps: loan.steps ?? [{ status: "requested" as const, at: loan._creationTime }],
    startDate: loan.startDate,
    endDate: loan.endDate,
    status: loan.status,
    requestedAt: loan._creationTime,
    // names only: never expose email addresses to other users
    ownerName: firstName(owner),
    borrowerName: firstName(borrower),
    // recent automation activity; failure details are operator-only
    activity: events.map((e) => ({
      kind: e.kind,
      status: e.status,
      detail: isAdmin ? e.detail : undefined,
      at: e._creationTime,
    })),
  };
}

export const request = mutation({
  args: { toolId: v.id("tools"), startDate: v.string(), endDate: v.string(), note: v.optional(v.string()) },
  handler: async (ctx, { toolId, startDate, endDate, note }) => {
    const viewer = await requireViewer(ctx);
    await limit(ctx, "request", viewer._id);
    const tool = await ctx.db.get(toolId);
    if (!tool) throw new ConvexError("Listing not found.");
    if (tool.ownerId === viewer._id)
      throw new ConvexError("You can't borrow your own tool.");
    validateRange(startDate, endDate);
    await assertNoApprovedOverlap(ctx, toolId, startDate, endDate);

    const pending = await toolLoans(ctx, toolId, "requested");
    if (
      pending.some(
        (l) =>
          l.borrowerId === viewer._id &&
          rangesOverlap(startDate, endDate, l.startDate, l.endDate),
      )
    )
      throw new ConvexError("You already have a pending request for these dates.");

    const loanId = await insertLoan(ctx, {
      toolId,
      toolName: tool.name,
      toolDescription: tool.description,
      ownerId: tool.ownerId,
      borrowerId: viewer._id,
      ownerName: tool.ownerName ?? firstName((await ctx.db.get(tool.ownerId))?.name ?? ""),
      borrowerName: firstName(viewer.name),
      startDate,
      endDate,
      status: "requested",
    }, note);
    await scheduleNotify(ctx, loanId, "requested", "owner");
    return loanId;
  },
});

/** Every status change a person can make, in one place. */
const TRANSITIONS = {
  approve: { by: "owner", from: "requested", to: "approved", notify: "borrower",
    notActor: "Only the tool's owner can answer this request.", notFrom: "This request has already been answered." },
  decline: { by: "owner", from: "requested", to: "declined", notify: "borrower",
    notActor: "Only the tool's owner can answer this request.", notFrom: "This request has already been answered." },
  return: { by: "owner", from: "approved", to: "returned", notify: "borrower",
    notActor: "Only the tool's owner can mark it returned.", notFrom: "Only approved loans can be marked returned." },
  cancel: { by: "borrower", from: "requested", to: "cancelled", notify: "owner",
    notActor: "You can only cancel your own requests.", notFrom: "Only pending requests can be cancelled." },
} as const satisfies Record<string, {
  by: Recipient; from: LoanStatus; to: LoanStatus; notify: Recipient; notActor: string; notFrom: string;
}>;

async function transition(ctx: MutationCtx, loanId: Id<"loans">, action: keyof typeof TRANSITIONS, note?: string) {
  const t = TRANSITIONS[action];
  const viewer = await requireViewer(ctx);
  await limit(ctx, "answer", viewer._id);
  const loan = await ctx.db.get(loanId);
  if (!loan) throw new ConvexError("Loan not found.");
  if ((t.by === "owner" ? loan.ownerId : loan.borrowerId) !== viewer._id)
    throw new ConvexError(t.notActor);
  if (loan.status !== t.from) throw new ConvexError(t.notFrom);
  if (action === "approve")
    await assertNoApprovedOverlap(ctx, loan.toolId, loan.startDate, loan.endDate, loan._id);
  await setLoanStatus(ctx, loan, t.to, action === "return" ? { returnedAt: Date.now() } : {}, note);
  if (action === "approve" || action === "return") await syncTool(ctx, loan.toolId);
  await scheduleNotify(ctx, loanId, t.to, t.notify);
}

/** Owner approves or declines a pending request on their own tool. */
export const decide = mutation({
  args: { loanId: v.id("loans"), decision: v.union(v.literal("approve"), v.literal("decline")), note: v.optional(v.string()) },
  handler: (ctx, { loanId, decision, note }) => transition(ctx, loanId, decision, note),
});

/** Owner confirms they got the tool back. */
export const markReturned = mutation({
  args: { loanId: v.id("loans"), note: v.optional(v.string()) },
  handler: (ctx, { loanId, note }) => transition(ctx, loanId, "return", note),
});

/** Borrower withdraws their own pending request. */
export const cancel = mutation({
  args: { loanId: v.id("loans"), note: v.optional(v.string()) },
  handler: (ctx, { loanId, note }) => transition(ctx, loanId, "cancel", note),
});

/**
 * Admin override: an admin moves any open loan on, as owner or borrower could, with the same date checks.
 * The step's note says an admin did it; both people are told.
 */
const OVERRIDES = {
  approve: { from: ["requested"], to: "approved" },
  decline: { from: ["requested"], to: "declined" },
  return: { from: ["approved"], to: "returned" },
  cancel: { from: ["requested", "approved"], to: "cancelled" },
} as const satisfies Record<string, { from: readonly LoanStatus[]; to: LoanStatus }>;

export const override = mutation({
  args: { loanId: v.id("loans"), action: v.union(v.literal("approve"), v.literal("decline"), v.literal("return"), v.literal("cancel")), note: v.optional(v.string()) },
  handler: async (ctx, { loanId, action, note }) => {
    const admin = await requireAdmin(ctx);
    await limit(ctx, "answer", admin._id);
    const loan = await ctx.db.get(loanId);
    if (!loan) throw new ConvexError("Loan not found.");
    const o = OVERRIDES[action];
    if (!(o.from as readonly LoanStatus[]).includes(loan.status)) throw new ConvexError(`A ${loan.status} loan can't be changed that way.`);
    if (action === "approve") await assertNoApprovedOverlap(ctx, loan.toolId, loan.startDate, loan.endDate, loan._id);
    const said = note?.trim();
    await setLoanStatus(ctx, loan, o.to, action === "return" ? { returnedAt: Date.now() } : {}, said ? `By an admin: ${said}` : "By an admin.");
    if (action !== "decline") await syncTool(ctx, loan.toolId);
    await scheduleNotify(ctx, loanId, o.to, "owner");
    await scheduleNotify(ctx, loanId, o.to, "borrower");
  },
});

export const myRequests = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return [];
    const loans = openPlusRecent(
      await Promise.all(
        OPEN_STATUSES.map((s) =>
          ctx.db
            .query("loans")
            .withIndex("by_borrower_status", (q) => q.eq("borrowerId", viewer._id).eq("status", s))
            .collect(),
        ),
      ),
      await ctx.db
        .query("loans")
        .withIndex("by_borrower", (q) => q.eq("borrowerId", viewer._id))
        .order("desc")
        .take(RECENT_CLOSED),
    );
    return await detailed(ctx, loans, viewer.role === "admin");
  },
});

export const incoming = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return [];
    const loans = openPlusRecent(
      await Promise.all(
        OPEN_STATUSES.map((s) =>
          ctx.db
            .query("loans")
            .withIndex("by_owner_status", (q) => q.eq("ownerId", viewer._id).eq("status", s))
            .collect(),
        ),
      ),
      await ctx.db
        .query("loans")
        .withIndex("by_owner", (q) => q.eq("ownerId", viewer._id))
        .order("desc")
        .take(RECENT_CLOSED),
    );
    return await detailed(ctx, loans, viewer.role === "admin");
  },
});

/** Admin: every open loan plus recent history. */
export const all = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    // shortcut: open loans are loaded in full; paginate once there are thousands.
    const loans = openPlusRecent(
      await Promise.all(
        OPEN_STATUSES.map((s) =>
          ctx.db.query("loans").withIndex("by_status_end", (q) => q.eq("status", s)).collect(),
        ),
      ),
      await ctx.db.query("loans").order("desc").take(200),
    );
    return await detailed(ctx, loans, true);
  },
});

/** The tool's approved date ranges, for the borrow calendar; an overdue loan runs on until it's returned. Dates only: who has it stays private. */
export const booked = query({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    if (!(await getViewer(ctx))) return [];
    const approved = await toolLoans(ctx, toolId, "approved");
    return approved.map((l) => ({ start: l.startDate, end: heldUntil(l) }));
  },
});

/** Daily: requests still unanswered after their pick-up day become expired; the borrower is told. */
export const expireRequests = internalMutation({
  args: {},
  handler: async (ctx) => {
    const today = todayUtc();
    const stale = (await ctx.db.query("loans").withIndex("by_status_end", (q) => q.eq("status", "requested")).collect())
      .filter((l) => l.startDate < today);
    for (const l of stale) {
      await setLoanStatus(ctx, l, "expired");
      await scheduleNotify(ctx, l._id, "expired", "borrower");
    }
    return stale.length;
  },
});

// What the status filter offers: stored statuses, plus three that split "approved" by its due date.
const stateV = v.union(
  v.literal("requested"), v.literal("approved"), v.literal("due"), v.literal("overdue"),
  v.literal("returned"), v.literal("declined"), v.literal("cancelled"), v.literal("expired"),
);
type State = Infer<typeof stateV>;

/**
 * One page of a loan list, searched, filtered and paged by Convex: the owner's (Incoming), the borrower's
 * (Borrowed) or, for admins, everyone's. total is exact when it is cheap: a counter for a stored status, an
 * index count of the (small) active set for the date-split ones; a text search has none.
 */
export const list = query({
  args: { side: v.union(v.literal("owner"), v.literal("borrower"), v.literal("all")), state: v.optional(stateV), q: v.optional(v.string()), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { side, state, q, paginationOpts }) => {
    const me = side === "all" ? await requireAdmin(ctx) : await requireViewer(ctx);
    const today = todayUtc();
    const words = q?.trim().slice(0, 80);
    const stored: LoanStatus | undefined = state === "due" || state === "overdue" ? "approved" : state;
    const field = side === "owner" ? "ownerId" : "borrowerId";

    // The date split of "approved" as an index range on endDate (or a filter after a search).
    const split = <R extends { lt(f: "endDate", d: string): R; eq(f: "endDate", d: string): R; gt(f: "endDate", d: string): R }>(r: R) =>
      state === "overdue" ? r.lt("endDate", today) : state === "due" ? r.eq("endDate", today) : state === "approved" ? r.gt("endDate", today) : r;
    const byStatus = (s: LoanStatus) => side === "all"
      ? ctx.db.query("loans").withIndex("by_status_end", (r) => split(r.eq("status", s) as never))
      : ctx.db.query("loans").withIndex(side === "owner" ? "by_owner_status" : "by_borrower_status", (r) => split(r.eq(field as never, me._id).eq("status", s) as never));

    let page;
    if (words) {
      page = await ctx.db.query("loans")
        .withSearchIndex("search", (r) => {
          let x = r.search("searchText", words);
          if (side !== "all") x = x.eq(field, me._id);
          return stored ? x.eq("status", stored) : x;
        })
        .filter((f) => state === "overdue" ? f.lt(f.field("endDate"), today) : state === "due" ? f.eq(f.field("endDate"), today)
          : state === "approved" ? f.gt(f.field("endDate"), today) : true)
        .paginate(paginationOpts);
    } else if (stored) page = await byStatus(stored).order("desc").paginate(paginationOpts);
    else page = await (side === "all" ? ctx.db.query("loans") : ctx.db.query("loans").withIndex(side === "owner" ? "by_owner" : "by_borrower", (r) => r.eq(field as never, me._id)))
      .order("desc").paginate(paginationOpts);

    const who = side === "all" ? "all" : `${side}:${me._id}`;
    const total = words ? null
      : stored === "approved" ? (await byStatus("approved").collect()).length // the active set: small by nature
      : await count(ctx, stored ? `${who}:${stored}` : who);
    return { page: await detailed(ctx, page.page, me.role === "admin"), isDone: page.isDone, continueCursor: page.continueCursor, total };
  },
});

/** One loan, for a link to it (?loan=) that may not be on the current page. */
export const one = query({
  args: { loanId: v.id("loans") },
  handler: async (ctx, { loanId }) => {
    const me = await requireViewer(ctx);
    const loan = await ctx.db.get(loanId);
    if (!loan || (loan.ownerId !== me._id && loan.borrowerId !== me._id && me.role !== "admin")) return null;
    return (await detailed(ctx, [loan], me.role === "admin"))[0];
  },
});

/** A tool's loans, newest first, for its record in Listings: the owner's or an admin's. */
export const forTool = query({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const me = await requireViewer(ctx);
    const tool = await ctx.db.get(toolId);
    if (!tool || (tool.ownerId !== me._id && me.role !== "admin")) return [];
    // shortcut: the 50 most recent loans of one tool; page this if a tool's record grows past that.
    const loans = await ctx.db.query("loans").withIndex("by_tool", (r) => r.eq("toolId", toolId)).order("desc").take(50);
    return detailed(ctx, loans, me.role === "admin");
  },
});
