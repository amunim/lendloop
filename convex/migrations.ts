import { internalMutation } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { firstName } from "./lib/auth";
import { syncTool } from "./lib/availability";
import { bump } from "./lib/counters";
import { refreshTie } from "./lib/ties";
import { loanSearchText } from "./lib/writes";

/**
 * Fills what the paged lists read, for rows written before it existed: names and search text on loans and tools,
 * dueBack, every counter, the Borrowers rows, users.listings. Safe to run again: it rebuilds rather than adds.
 * Run once after deploying: npx convex run migrations:backfill [--prod]
 * shortcut: one transaction over every row; split it into batches past a few thousand loans.
 */
export const backfill = internalMutation({
  args: {},
  handler: async (ctx) => {
    for (const c of await ctx.db.query("counters").collect()) await ctx.db.delete(c._id);
    // ties are rebuilt from loans; the owners' notes on them are carried over
    const notes = new Map<string, { note?: string; noteAt?: number }>();
    for (const t of await ctx.db.query("ties").collect()) { if (t.note) notes.set(`${t.ownerId}|${t.borrowerId}`, { note: t.note, noteAt: t.noteAt }); await ctx.db.delete(t._id); }

    const users = new Map((await ctx.db.query("users").collect()).map((u) => [u._id, u]));
    const name = (id: Id<"users">) => firstName(users.get(id)?.name ?? "");
    const listings = new Map<Id<"users">, number>();

    for (const t of await ctx.db.query("tools").collect()) {
      const ownerName = t.ownerName ?? name(t.ownerId);
      await ctx.db.patch(t._id, { ownerName, searchText: `${t.name} ${t.description} ${ownerName}` });
      await syncTool(ctx, t._id);
      for (const k of ["tools:all", `tools:owner:${t.ownerId}`, `tools:cat:${t.category}`]) await bump(ctx, k, 1);
      listings.set(t.ownerId, (listings.get(t.ownerId) ?? 0) + 1);
    }
    for (const u of users.values()) await ctx.db.patch(u._id, { listings: listings.get(u._id) ?? 0 });
    await bump(ctx, "lenders", listings.size);

    const pairs = new Map<string, [Id<"users">, Id<"users">]>();
    for (const l of await ctx.db.query("loans").collect()) {
      const ownerName = l.ownerName ?? name(l.ownerId), borrowerName = l.borrowerName ?? name(l.borrowerId);
      // Steps only from times we know: the request, and a return. Other answers predate steps and show undated.
      const steps = l.steps ?? [{ status: "requested" as const, at: l._creationTime }, ...(l.returnedAt ? [{ status: "returned" as const, at: l.returnedAt }] : [])];
      const toolDescription = l.toolDescription ?? (await ctx.db.get(l.toolId))?.description;
      await ctx.db.patch(l._id, { ownerName, borrowerName, steps, toolDescription, searchText: loanSearchText(l.toolName, ownerName, borrowerName) });
      for (const k of [`owner:${l.ownerId}`, `borrower:${l.borrowerId}`, "all"]) { await bump(ctx, k, 1); await bump(ctx, `${k}:${l.status}`, 1); }
      pairs.set(`${l.ownerId}|${l.borrowerId}`, [l.ownerId, l.borrowerId]);
    }
    for (const [o, b] of pairs.values()) await refreshTie(ctx, o, b);
    for (const t of await ctx.db.query("ties").collect()) { const n = notes.get(`${t.ownerId}|${t.borrowerId}`); if (n) await ctx.db.patch(t._id, n); }

    const failed = await ctx.db.query("automationEvents").withIndex("by_status", (q) => q.eq("status", "failed")).collect();
    await bump(ctx, "events:failed", failed.length);
    return { users: users.size, lenders: listings.size, loans: pairs.size, failed: failed.length };
  },
});
