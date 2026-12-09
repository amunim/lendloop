import type { MutationCtx, QueryCtx } from "../_generated/server";

const row = (ctx: QueryCtx, key: string) => ctx.db.query("counters").withIndex("by_key", (q) => q.eq("key", key)).unique();

/** Adds `by` to a total; called in the same transaction as the write it counts. */
export async function bump(ctx: MutationCtx, key: string, by: number) {
  const r = await row(ctx, key);
  if (r) await ctx.db.patch(r._id, { n: r.n + by });
  else await ctx.db.insert("counters", { key, n: by });
}

export const count = async (ctx: QueryCtx, key: string) => (await row(ctx, key))?.n ?? 0;
