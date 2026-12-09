import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { internalMutation, mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { firstName, getViewer, requireAdmin, requireViewer } from "./lib/auth";
import { limit } from "./lib/limits";
import { bump, count } from "./lib/counters";
import { setLoanStatus } from "./lib/writes";
import { refreshTie } from "./lib/ties";
import { categoryV, conditionV } from "./lib/constants";
import { OPEN_STATUSES, toolLoans } from "./lib/loans";
import { rangesOverlap, todayUtc } from "./lib/dates";
import { scheduleNotify } from "./lib/schedule";
import { availabilityFrom, availabilityOf, syncTool } from "./lib/availability";

function clean(input: { name: string; description: string }) {
  const name = input.name.trim();
  const description = input.description.trim();
  if (name.length < 2 || name.length > 80)
    throw new ConvexError("Name must be 2-80 characters.");
  if (description.length < 1 || description.length > 500)
    throw new ConvexError("Description must be 1-500 characters.");
  return { name, description };
}

/**
 * PUBLIC (no auth). Deliberately returns only name + category: no owner,
 * no description, no ids beyond the tool's own. Tools out on loan are left out
 * (read by index), so the list reads as "available".
 */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const free = await Promise.all((["available", "reserved"] as const).map((s) =>
      ctx.db.query("tools").withIndex("by_status", (q) => q.eq("status", s)).order("desc").take(100)));
    return free.flat().slice(0, 100).map((t) => ({ _id: t._id, name: t.name, category: t.category }));
  },
});

/** The landing page's search: names and shelves of tools on offer, nothing about owners. */
export const searchPublic = query({
  args: { q: v.string(), category: v.optional(categoryV), condition: v.optional(conditionV), from: v.optional(v.string()), to: v.optional(v.string()) },
  handler: async (ctx, a) => {
    const words = a.q.trim().toLowerCase().slice(0, 80);
    if (!words) return [];
    const hits = await ctx.db.query("tools").withSearchIndex("search", (s) => {
      const x = s.search("searchText", words);
      const y = a.category ? x.eq("category", a.category) : x;
      return a.condition ? y.eq("condition", a.condition) : y;
    }).take(30);
    const today = todayUtc();
    // searchText includes the owner's first name; drop hits that matched only on it
    const terms = words.split(/\s+/);
    return hits
      .filter((t) => terms.some((w) => `${t.name} ${t.description}`.toLowerCase().includes(w)))
      // free on the dates asked for, as in browse; an overdue tool isn't back
      .filter((t) => !a.from || !a.to || !(t.booked ?? []).some((b) => (b.start <= today && b.end < today) || rangesOverlap(a.from!, a.to!, b.start, b.end)))
      .slice(0, 8)
      .map((t) => ({ name: t.name, category: t.category }));
  },
});

/** A listing as neighbours see it: owner's first name only, availability with dates. */
async function shelfRow(ctx: QueryCtx, t: Doc<"tools">, viewerId: Id<"users">, owners: Map<Id<"users">, Promise<Doc<"users"> | null>>) {
  if (!owners.has(t.ownerId)) owners.set(t.ownerId, ctx.db.get(t.ownerId));
  const owner = await owners.get(t.ownerId)!;
  return {
    _id: t._id,
    name: t.name,
    category: t.category,
    condition: t.condition,
    description: t.description,
    ownerName: t.ownerName ?? firstName(owner?.name ?? ""),
    ownerTrusted: owner?.trustedLender ?? false,
    mine: t.ownerId === viewerId,
    ...availabilityOf(t),
  };
}
const shelfRows = (ctx: QueryCtx, tools: Doc<"tools">[], viewerId: Id<"users">) => {
  const owners = new Map<Id<"users">, Promise<Doc<"users"> | null>>();
  return Promise.all(tools.map((t) => shelfRow(ctx, t, viewerId, owners)));
};
const toolText = (name: string, description: string, ownerName: string) => `${name} ${description} ${ownerName}`;
const page = <T,>(p: { isDone: boolean; continueCursor: string }, rows: T[], total: number | null) => ({ page: rows, isDone: p.isDone, continueCursor: p.continueCursor, total });

/**
 * Browse: Convex searches (search index), filters (index or server filter) and pages; the browser only shows the page.
 * Sorted by an index: name, shelf or lender. A text search is ordered by relevance instead.
 * "Free on these dates" can't be an index (it reads the tool's booked ranges), so it trims the page on the server:
 * a page can come back short, and Next goes on from where the scan stopped.
 */
export const browse = query({
  args: {
    q: v.optional(v.string()),
    category: v.optional(categoryV),
    condition: v.optional(conditionV),
    from: v.optional(v.string()),
    to: v.optional(v.string()),
    sort: v.union(v.literal("name"), v.literal("shelf"), v.literal("lender")),
    desc: v.boolean(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, a) => {
    const viewer = await requireViewer(ctx);
    if (a.paginationOpts.numItems > 50) throw new ConvexError("Bad page.");
    if ((a.q?.length ?? 0) > 80) throw new ConvexError("Search is too long.");
    if (!!a.from !== !!a.to || (a.from && a.to && a.from > a.to)) throw new ConvexError("Pick both dates, start first.");
    const words = a.q?.trim();
    const order = a.desc ? "desc" : "asc";
    const base = words
      ? ctx.db.query("tools").withSearchIndex("search", (s) => {
          let x = s.search("searchText", words);
          if (a.category) x = x.eq("category", a.category);
          return a.condition ? x.eq("condition", a.condition) : x;
        })
      : (a.category ? ctx.db.query("tools").withIndex("by_category", (q) => q.eq("category", a.category!))
        : ctx.db.query("tools").withIndex(a.sort === "lender" ? "by_lender" : a.sort === "shelf" ? "by_category" : "by_name"))
          .order(order)
          .filter((f) => (a.condition ? f.eq(f.field("condition"), a.condition) : true));
    const p = await base.paginate(a.paginationOpts);
    const today = todayUtc();
    // free on the dates asked for; an overdue tool isn't back, so it is never free
    const tools = a.from && a.to
      ? p.page.filter((t) => !(t.booked ?? []).some((b) => (b.start <= today && b.end < today) || rangesOverlap(a.from!, a.to!, b.start, b.end)))
      : p.page;
    const everything = await count(ctx, "tools:all");
    const total = words || a.condition || a.from ? null : a.category ? await count(ctx, `tools:cat:${a.category}`) : everything;
    return { ...page(p, await shelfRows(ctx, tools, viewer._id), total), everything };
  },
});

/** Admin: every listing, newest first, or a search over them. */
export const all = query({
  args: { q: v.optional(v.string()), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { q, paginationOpts }) => {
    const me = await requireAdmin(ctx);
    const words = q?.trim().slice(0, 80);
    const p = await (words ? ctx.db.query("tools").withSearchIndex("search", (s) => s.search("searchText", words)) : ctx.db.query("tools").order("desc"))
      .paginate(paginationOpts);
    // admins also get the owner id, to set their trust from the listing
    const rows = (await shelfRows(ctx, p.page, me._id)).map((r, i) => ({ ...r, ownerId: p.page[i].ownerId }));
    return page(p, rows, words ? null : await count(ctx, "tools:all"));
  },
});

/** The owner's own tools, whole: the dashboard's shelf and charts (an owner lists a handful). */
export const myListings = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return [];
    const tools = await ctx.db.query("tools").withIndex("by_owner", (q) => q.eq("ownerId", viewer._id)).order("desc").collect();
    return tools.map((t) => ({ ...t, ...availabilityOf(t) }));
  },
});

const toolState = v.union(v.literal("available"), v.literal("reserved"), v.literal("on_loan"), v.literal("overdue"));

/**
 * Listings: one page of the owner's tools, searched and filtered by Convex. Each row brings who has it or asked
 * for it, read from that tool's loans by index (two small reads a row), so the page never loads every loan.
 */
export const mine = query({
  args: { q: v.optional(v.string()), state: v.optional(toolState), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { q, state, paginationOpts }) => {
    const me = await requireViewer(ctx);
    const today = todayUtc();
    const words = q?.trim().slice(0, 80);
    const status = state === "overdue" ? "on_loan" : state;
    // on_loan splits by dueBack: before today is overdue
    const byState = () => ctx.db.query("tools").withIndex("by_owner_status", (r) => {
      const x = r.eq("ownerId", me._id).eq("status", status!);
      return state === "overdue" ? x.lt("dueBack", today) : state === "on_loan" ? x.gte("dueBack", today) : x;
    });
    const p = await (words
      ? ctx.db.query("tools").withSearchIndex("search", (s) => s.search("searchText", words).eq("ownerId", me._id))
          .filter((f) => !status ? true : state === "overdue" ? f.and(f.eq(f.field("status"), "on_loan"), f.lt(f.field("dueBack"), today))
            : state === "on_loan" ? f.and(f.eq(f.field("status"), "on_loan"), f.gte(f.field("dueBack"), today)) : f.eq(f.field("status"), status))
      : status ? byState().order("desc") : ctx.db.query("tools").withIndex("by_owner", (r) => r.eq("ownerId", me._id)).order("desc")
    ).paginate(paginationOpts);

    const rows = await Promise.all(p.page.map(async (t) => {
      const out = await ctx.db.query("loans").withIndex("by_tool_status", (r) => r.eq("toolId", t._id).eq("status", "approved")).first(); // out now, or the next booking
      const asked = out ? null : await ctx.db.query("loans").withIndex("by_tool_status", (r) => r.eq("toolId", t._id).eq("status", "requested")).first();
      const now = out ?? asked;
      return { ...t, ...availabilityOf(t), now: now && { _id: now._id, status: now.status, borrowerName: firstName(now.borrowerName ?? ""), startDate: now.startDate, endDate: now.endDate } };
    }));
    const total = words ? null : status ? (await byState().collect()).length : await count(ctx, `tools:owner:${me._id}`);
    return page(p, rows, total);
  },
});

/** Lister count, listings count and the per-shelf total move together. */
async function countTool(ctx: MutationCtx, t: Pick<Doc<"tools">, "ownerId" | "category">, by: 1 | -1) {
  for (const k of ["tools:all", `tools:owner:${t.ownerId}`, `tools:cat:${t.category}`]) await bump(ctx, k, by);
  const owner = await ctx.db.get(t.ownerId);
  if (!owner) return;
  const listings = (owner.listings ?? 0) + by;
  await ctx.db.patch(owner._id, { listings });
  if (listings === 0 || (listings === 1 && by === 1)) await bump(ctx, "lenders", by); // became, or stopped being, a lender
}

export const create = mutation({
  args: {
    name: v.string(),
    category: categoryV,
    condition: conditionV,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const viewer = await requireViewer(ctx);
    await limit(ctx, "listing", viewer._id);
    const { name, description } = clean(args);
    const ownerName = firstName(viewer.name);
    const id = await ctx.db.insert("tools", {
      ownerId: viewer._id,
      ownerName,
      name,
      description,
      category: args.category,
      condition: args.condition,
      status: "available",
      searchText: toolText(name, description, ownerName),
    });
    await countTool(ctx, { ownerId: viewer._id, category: args.category }, 1);
    return id;
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: categoryV,
    condition: conditionV,
    description: v.string(),
  },
  handler: async (ctx, { toolId, ...args }) => {
    const viewer = await requireViewer(ctx);
    await limit(ctx, "listing", viewer._id);
    const tool = await ctx.db.get(toolId);
    if (!tool) throw new ConvexError("Listing not found.");
    // Edit is owner-only, even for admins (admins moderate, they don't edit).
    if (tool.ownerId !== viewer._id)
      throw new ConvexError("You can only edit your own listings.");
    const { name, description } = clean(args);
    if (args.category !== tool.category) {
      await bump(ctx, `tools:cat:${tool.category}`, -1);
      await bump(ctx, `tools:cat:${args.category}`, 1);
    }
    await ctx.db.patch(toolId, {
      name,
      description,
      category: args.category,
      condition: args.condition,
      searchText: toolText(name, description, tool.ownerName ?? firstName(viewer.name)),
    });
  },
});

/**
 * Owner: may delete unless a loan is currently approved (return it first);
 * pending requests are cancelled. Admin: may remove any listing; every open
 * loan is cancelled. Affected borrowers are notified via n8n.
 */
export const remove = mutation({
  args: { toolId: v.id("tools") },
  handler: async (ctx, { toolId }) => {
    const viewer = await requireViewer(ctx);
    await limit(ctx, "listing", viewer._id);
    const tool = await ctx.db.get(toolId);
    if (!tool) throw new ConvexError("Listing not found.");
    const isOwner = tool.ownerId === viewer._id;
    const isAdmin = viewer.role === "admin";
    if (!isOwner && !isAdmin)
      throw new ConvexError("You can only delete your own listings.");

    const open = (
      await Promise.all(OPEN_STATUSES.map((s) => toolLoans(ctx, toolId, s)))
    ).flat();
    // Owners (admins included) return the tool first; only moderating someone else's listing cancels a live loan.
    if (isOwner && open.some((l) => l.status === "approved"))
      throw new ConvexError(
        "This tool is on loan. Mark it returned before deleting.",
      );

    for (const l of open) {
      await setLoanStatus(ctx, l, "cancelled");
      await scheduleNotify(ctx, l._id, "cancelled", "borrower");
    }
    await ctx.db.delete(toolId);
    await countTool(ctx, tool, -1);
  },
});

/**
 * Moves "reserved" tools whose loan has started to "on_loan" (cron, just after midnight UTC).
 * With all: true it re-syncs every tool from its loans, to fill rows written before these fields existed.
 */
export const refreshAvailability = internalMutation({
  args: { all: v.optional(v.boolean()) },
  handler: async (ctx, { all }) => {
    const tools = all
      ? await ctx.db.query("tools").collect()
      : await ctx.db.query("tools").withIndex("by_status", (q) => q.eq("status", "reserved")).collect();
    for (const t of tools) {
      if (all) { await syncTool(ctx, t._id); continue; }
      const status = availabilityFrom(t.booked ?? []);
      if (status !== t.status) await ctx.db.patch(t._id, { status });
    }
    // Loans due back yesterday and still out turned overdue overnight: their Borrowers rows change standing.
    const yesterday = new Date(Date.parse(todayUtc() + "T00:00:00Z") - 864e5).toISOString().slice(0, 10);
    for (const l of await ctx.db.query("loans").withIndex("by_status_end", (q) => q.eq("status", "approved").eq("endDate", yesterday)).collect())
      await refreshTie(ctx, l.ownerId, l.borrowerId);
  },
});
