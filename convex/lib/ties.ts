import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { todayUtc } from "./dates";
import { outcomeOf, tally, trust } from "./standing";
import { bump } from "./counters";

/**
 * Rebuilds one owner-borrower row from that pair's loans (a handful), so the Borrowers page can page, search and
 * filter by standing through indexes. Runs in the same transaction as every loan write, and daily for loans that
 * turned overdue overnight (a change no write marks).
 */
export async function refreshTie(ctx: MutationCtx, ownerId: Id<"users">, borrowerId: Id<"users">) {
  const today = todayUtc();
  const loans = await ctx.db.query("loans").withIndex("by_pair", (q) => q.eq("ownerId", ownerId).eq("borrowerId", borrowerId)).collect();
  const rows = loans.flatMap((l) => { const o = outcomeOf(l, today); return o ? [{ l, o }] : []; });
  const tie = await ctx.db.query("ties").withIndex("by_pair", (q) => q.eq("ownerId", ownerId).eq("borrowerId", borrowerId)).unique();
  const was = tie?.standing;
  if (!rows.length) {
    // a row the owner wrote a note on stays (its note is theirs), with nothing open
    if (tie?.note) { await ctx.db.patch(tie._id, { waiting: false, asked: 0 }); return; }
    if (tie) { await ctx.db.delete(tie._id); await bump(ctx, `ties:${ownerId}`, -1); await bump(ctx, `ties:${ownerId}:${was}`, -1); }
    return;
  }
  const t = tally(rows.map((r) => r.o));
  const name = rows[0].l.borrowerName ?? (await ctx.db.get(borrowerId))?.name.split(" ")[0] ?? "";
  const fields = { name, last: rows.reduce((m, r) => (r.l.startDate > m ? r.l.startDate : m), ""), waiting: t.asked > 0, standing: trust(t).label, ...t };
  if (tie) await ctx.db.patch(tie._id, fields);
  else { await ctx.db.insert("ties", { ownerId, borrowerId, ...fields }); await bump(ctx, `ties:${ownerId}`, 1); }
  if (was !== fields.standing) {
    if (was) await bump(ctx, `ties:${ownerId}:${was}`, -1);
    await bump(ctx, `ties:${ownerId}:${fields.standing}`, 1);
  }
}
