import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { mutation, query } from "./_generated/server";
import { count } from "./lib/counters";
import type { Id } from "./_generated/dataModel";
import { firstName, getViewer, requireAdmin, requireViewer } from "./lib/auth";
import { limit } from "./lib/limits";

/** Called by the client right after sign-in. Creates/updates our own user row. */
export const store = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new ConvexError("Please sign in.");

    const email = identity.email ?? "";
    const name =
      identity.name ?? identity.givenName ?? email.split("@")[0] ?? "Neighbor";
    const adminEmails = (process.env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    // Only a *verified* email may bootstrap admin.
    const shouldBeAdmin =
      identity.emailVerified === true &&
      adminEmails.includes(email.toLowerCase());

    const existing = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier),
      )
      .unique();

    if (existing) {
      const patch: { name?: string; email?: string; role?: "admin" } = {};
      if (existing.name !== name) patch.name = name;
      if (existing.email !== email) patch.email = email;
      if (shouldBeAdmin && existing.role !== "admin") patch.role = "admin";
      if (Object.keys(patch).length) await ctx.db.patch(existing._id, patch);
      return existing._id;
    }
    return await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      name,
      email,
      role: shouldBeAdmin ? "admin" : "user",
      trustedLender: false,
    });
  },
});

export const me = query({
  args: {},
  handler: async (ctx) => {
    const viewer = await getViewer(ctx);
    if (!viewer) return null;
    return {
      _id: viewer._id,
      name: firstName(viewer.name),
      role: viewer.role,
      trustedLender: viewer.trustedLender,
    };
  },
});

/** Admin: one page of lenders (users with a listing), or a search over them, each with a few of their tools. */
export const lenders = query({
  args: { q: v.optional(v.string()), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { q, paginationOpts }) => {
    await requireAdmin(ctx);
    const words = q?.trim().slice(0, 80);
    const p = await (words
      ? ctx.db.query("users").withSearchIndex("search", (s) => s.search("name", words)).filter((f) => f.gt(f.field("listings"), 0))
      : ctx.db.query("users").withIndex("by_listings", (r) => r.gt("listings", 0)).order("desc")
    ).paginate(paginationOpts);
    const page = await Promise.all(p.page.map(async (u) => {
      const tools = await ctx.db.query("tools").withIndex("by_owner", (r) => r.eq("ownerId", u._id)).order("desc").take(6);
      return { _id: u._id, name: u.name, trustedLender: u.trustedLender, listings: u.listings ?? 0,
        tools: tools.map((t) => ({ _id: t._id, name: t.name, category: t.category })) };
    }));
    return { page, isDone: p.isDone, continueCursor: p.continueCursor, total: words ? null : await count(ctx, "lenders") };
  },
});

export const setTrustedLender = mutation({
  args: { userId: v.id("users"), trusted: v.boolean() },
  handler: async (ctx, { userId, trusted }) => {
    const admin = await requireAdmin(ctx);
    await limit(ctx, "answer", admin._id);
    const user = await ctx.db.get(userId);
    if (!user) throw new ConvexError("User not found.");
    await ctx.db.patch(userId, { trustedLender: trusted });
  },
});

/** The viewer opened their notifications: everything up to now counts as seen. */
export const markNotificationsSeen = mutation({
  args: {},
  handler: async (ctx) => {
    const me = await requireViewer(ctx);
    await ctx.db.patch(me._id, { notificationsSeenAt: Date.now() });
  },
});

/** The sidebar's three counts: four counter reads, no loans, no tools. */
export const counts = query({
  args: {},
  handler: async (ctx) => {
    const me = await getViewer(ctx);
    if (!me) return null;
    const [waiting, listings, asked, approved] = await Promise.all(
      [`owner:${me._id}:requested`, `tools:owner:${me._id}`, `borrower:${me._id}:requested`, `borrower:${me._id}:approved`].map((k) => count(ctx, k)));
    return { waiting, listings, borrowing: asked + approved };
  },
});
