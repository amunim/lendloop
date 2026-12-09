import { v } from "convex/values";
import { internalMutation, type MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { todayUtc } from "./lib/dates";
import { loanSearchText } from "./lib/writes";

/**
 * Sample accounts and loans covering every state a loan or listing can be in, from three sides:
 * a reviewer admin, a regular neighbour, and the existing owner. Dates are relative to today.
 * Run once, then rebuild the derived data:
 *   npx convex run seed:accounts '{"issuer":"https://<clerk>","admin":{...},"user":{...}}'
 *   npx convex run migrations:backfill
 * It does nothing the second time (it finds the neighbour's listings).
 */
const person = v.object({ clerkId: v.string(), name: v.string(), email: v.string() });

type Status = Doc<"loans">["status"];
const day = (offset: number) => new Date(Date.parse(todayUtc() + "T00:00:00Z") + offset * 864e5).toISOString().slice(0, 10);
const at = (offset: number, hour = 10) => Date.parse(`${day(offset)}T${String(hour).padStart(2, "0")}:00:00Z`);

export const accounts = internalMutation({
  args: { issuer: v.string(), admin: person, user: person },
  handler: async (ctx, { issuer, admin, user }) => {
    const upsert = async (p: typeof admin, role: "admin" | "user") => {
      const tokenIdentifier = `${issuer}|${p.clerkId}`;
      const found = await ctx.db.query("users").withIndex("by_token", (q) => q.eq("tokenIdentifier", tokenIdentifier)).unique();
      return found?._id ?? (await ctx.db.insert("users", { tokenIdentifier, name: p.name, email: p.email, role, trustedLender: false }));
    };
    const rileyId = await upsert(admin, "admin");
    const mayaId = await upsert(user, "user");
    if ((await ctx.db.query("tools").withIndex("by_owner_status", (q) => q.eq("ownerId", mayaId)).first()) !== null) return "already seeded";

    const users = await ctx.db.query("users").collect();
    const byName = (n: string) => users.find((u) => u.name === n || u.name.startsWith(n + " "))?._id ?? fail(`no user ${n}`);
    const owner = users.find((u) => u.role === "admin" && u._id !== rileyId)?._id ?? fail("no owner admin");
    const tools = await ctx.db.query("tools").collect();
    const toolOf = (n: string) => tools.find((t) => t.name === n) ?? fail(`no tool ${n}`);

    const listTool = async (ownerId: Id<"users">, name: string, category: Doc<"tools">["category"], condition: Doc<"tools">["condition"], description: string) => {
      const id = await ctx.db.insert("tools", { ownerId, name, category, condition, description, status: "available" });
      return (await ctx.db.get(id))!;
    };
    const jigsaw = await listTool(mayaId, "Jigsaw", "power-tools", "new",
      "Bosch cordless jigsaw with three blades for wood and one for metal. Battery lasts about an hour of cutting; the charger is in the case.");
    const tent = await listTool(mayaId, "Tent, 4-person", "camping", "good", "Two rooms, pegs and a mallet in the bag.");
    await listTool(rileyId, "Bike pump", "other", "good", "Floor pump with a gauge, fits both valve types.");

    const add = (t: Doc<"tools">, borrowerId: Id<"users">, start: number, end: number, steps: [Status, number, string?][], final?: Status) =>
      addLoan(ctx, t, borrowerId, day(start), day(end), steps, final);

    // Maya lends
    await add(jigsaw, byName("Ben"), -2, 2, [["requested", at(-4)], ["approved", at(-4, 18), "Blades are in the lid."]]); // out now, on time
    await add(tent, byName("Sam"), 12, 14, [["requested", at(-1), "For a weekend at the lake."]]); // waiting for her answer
    await add(tent, byName("Lina"), -30, -27, [["requested", at(-35)], ["approved", at(-34)], ["returned", at(-28, 17), "Dried it out before packing."]]); // back early
    await add(tent, byName("Jo"), 3, 5, [["requested", at(-3)], ["declined", at(-2), "Already promised to my sister that weekend."]]);
    // Maya borrows
    await add(toolOf("Hedge trimmer"), mayaId, -3, 0, [["requested", at(-5)], ["approved", at(-5, 12)]]); // due back today
    await add(toolOf("Socket set"), mayaId, -20, -18, [["requested", at(-22)], ["approved", at(-21)], ["returned", at(-15, 9), "Sorry, a few days late."]]); // back late
    await add(toolOf("Camping stove"), mayaId, 6, 7, [["requested", at(-6)], ["cancelled", at(-5), "Found one at my parents'."]]);
    await add(toolOf("Stand mixer"), mayaId, 4, 5, [["requested", at(-4)], ["approved", at(-3)], ["cancelled", at(-1), "By an admin: Priya is away until January."]]); // admin override
    await add(toolOf("Pressure washer"), mayaId, 8, 9, [["requested", at(0, 8), "Patio before the holidays."]]); // asks the owner
    // the owner borrows from Maya, and the reviewer asks the owner
    await add(tent, owner, -12, -10, [["requested", at(-15)], ["approved", at(-14)], ["returned", at(-10, 16)]]); // back on time
    await add(jigsaw, owner, 5, 6, [["requested", at(-1)]]);
    await add(toolOf("Cordless drill"), rileyId, 20, 22, [["requested", at(0, 9), "Putting up shelves."]]);
    // between other neighbours, for the admin's view of the street
    await add(toolOf("Carpet cleaner"), byName("Sara"), -4, -1, [["requested", at(-6)], ["approved", at(-6, 14)]]); // one day overdue
    await add(toolOf("Tile cutter"), byName("Ben"), -9, -8, [["requested", at(-12)]], "expired"); // never answered
    return "seeded";
  },
});

function fail(msg: string): never {
  throw new Error(msg);
}

/** A loan with its dated steps and the messages LendLoop sent about it; counters and ties are rebuilt by migrations:backfill. */
async function addLoan(ctx: MutationCtx, tool: Doc<"tools">, borrowerId: Id<"users">, startDate: string, endDate: string, steps: [Status, number, string?][], final?: Status) {
  const [ownerUser, borrower] = [await ctx.db.get(tool.ownerId), await ctx.db.get(borrowerId)];
  const ownerName = ownerUser!.name.split(/\s+/)[0], borrowerName = borrower!.name.split(/\s+/)[0];
  const last = steps[steps.length - 1];
  const loanId = await ctx.db.insert("loans", {
    toolId: tool._id, toolName: tool.name, toolDescription: tool.description, ownerId: tool.ownerId, borrowerId,
    startDate, endDate, status: final ?? last[0], returnedAt: last[0] === "returned" ? last[1] : undefined,
    steps: steps.map(([status, when, note]) => ({ status, at: when, note })),
    ownerName, borrowerName, searchText: loanSearchText(tool.name, ownerName, borrowerName),
  });
  for (const [status] of steps) {
    const to = status === "requested" ? "owner" : "borrower";
    await ctx.db.insert("automationEvents", { idempotencyKey: `notif:${loanId}:${status}:${to}`, loanId, kind: "notification", status: "sent", detail: "delivered via mock log" });
  }
  if (last[0] === "approved" && endDate < todayUtc())
    await ctx.db.insert("automationEvents", { idempotencyKey: `reminder:${loanId}:${todayUtc()}`, loanId, kind: "reminder", status: "sent", detail: "reminder logged (1 day(s) overdue)" });
  return loanId;
}
