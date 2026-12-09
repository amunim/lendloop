import { v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { ConvexError } from "convex/values";
import { mutation, query } from "./_generated/server";
import { cleanNote } from "./lib/writes";
import { requireViewer } from "./lib/auth";
import { limit } from "./lib/limits";
import { count } from "./lib/counters";
import { STANDINGS } from "./lib/standing";

/** Borrowers: one page of the people who asked the viewer, newest first, by standing or a name search. */
export const list = query({
  args: { q: v.optional(v.string()), standing: v.optional(v.string()), waiting: v.optional(v.boolean()), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { q, standing, waiting, paginationOpts }) => {
    const me = await requireViewer(ctx);
    const words = q?.trim().slice(0, 80);
    const p = await (words
      ? ctx.db.query("ties").withSearchIndex("search", (s) => { const x = s.search("name", words).eq("ownerId", me._id); return standing ? x.eq("standing", standing) : x; })
      : waiting ? ctx.db.query("ties").withIndex("by_owner_waiting", (r) => r.eq("ownerId", me._id).eq("waiting", true)).order("desc")
      : standing ? ctx.db.query("ties").withIndex("by_owner_standing", (r) => r.eq("ownerId", me._id).eq("standing", standing)).order("desc")
      : ctx.db.query("ties").withIndex("by_owner", (r) => r.eq("ownerId", me._id)).order("desc")
    ).paginate(paginationOpts);
    // People waiting on an answer are few (each has an open request), so an index read counts them.
    const waitingN = (await ctx.db.query("ties").withIndex("by_owner_waiting", (r) => r.eq("ownerId", me._id).eq("waiting", true)).collect()).length;
    const total = words ? null : waiting ? waitingN : await count(ctx, standing ? `ties:${me._id}:${standing}` : `ties:${me._id}`);
    // The standings this owner's borrowers actually have, for the filter (five counter reads).
    const standings = (await Promise.all(STANDINGS.map(async (s) => [s, await count(ctx, `ties:${me._id}:${s}`)] as const))).filter(([, n]) => n > 0).map(([s]) => s);
    return { page: p.page, isDone: p.isDone, continueCursor: p.continueCursor, total, standings, waiting: waitingN };
  },
});

/** One borrower's loans of the viewer's tools: the detail pane (a pair's history is short). */
export const detail = query({
  args: { borrowerId: v.id("users") },
  handler: async (ctx, { borrowerId }) => {
    const me = await requireViewer(ctx);
    const loans = await ctx.db.query("loans").withIndex("by_pair", (r) => r.eq("ownerId", me._id).eq("borrowerId", borrowerId)).collect();
    // The calendar and timeline need dates and names only: no activity, no other people.
    return loans.map((l) => ({ _id: l._id, toolId: l.toolId, borrowerId: l.borrowerId, toolName: l.toolName, startDate: l.startDate, endDate: l.endDate,
      status: l.status, returnedAt: l.returnedAt, requestedAt: l._creationTime, ownerName: l.ownerName ?? "", borrowerName: l.borrowerName ?? "", activity: [],
      steps: l.steps ?? [{ status: "requested" as const, at: l._creationTime }] }));
  },
});

/** The owner's private note about one borrower: kept on their Borrowers row, never shown to the borrower. */
export const setNote = mutation({
  args: { borrowerId: v.id("users"), note: v.string() },
  handler: async (ctx, { borrowerId, note }) => {
    const me = await requireViewer(ctx);
    await limit(ctx, "answer", me._id);
    const tie = await ctx.db.query("ties").withIndex("by_pair", (r) => r.eq("ownerId", me._id).eq("borrowerId", borrowerId)).unique();
    if (!tie) throw new ConvexError("This person hasn't asked to borrow from you.");
    const n = cleanNote(note);
    await ctx.db.patch(tie._id, { note: n, noteAt: n ? Date.now() : undefined });
  },
});
