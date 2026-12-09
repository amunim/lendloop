import { v } from "convex/values";
import type { MutationCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { toolLoans } from "./loans";
import { todayUtc } from "./dates";

export const availabilityV = v.union(v.literal("available"), v.literal("reserved"), v.literal("on_loan"));
export type Availability = "available" | "reserved" | "on_loan";
export type Booked = { start: string; end: string }[];

/** Today's availability from a tool's approved ranges: an approved loan that has started keeps it out, even when overdue. */
export function availabilityFrom(booked: Booked, today = todayUtc()): Availability {
  return booked.some((b) => b.start <= today) ? "on_loan" : booked.length ? "reserved" : "available";
}

/** What a tool row says about itself; older rows written before these fields count as free until synced. */
export function availabilityOf(tool: Doc<"tools">) {
  const booked = tool.booked ?? [];
  return { availability: availabilityFrom(booked), booked };
}

/**
 * Copies the tool's approved loans onto the tool row, so lists and sorting read one table.
 * Called in the same transaction as every change to the approved set (approve, return, cancel by removal).
 */
export async function syncTool(ctx: MutationCtx, toolId: Id<"tools">) {
  const tool = await ctx.db.get(toolId);
  if (!tool) return;
  const booked = (await toolLoans(ctx, toolId, "approved"))
    .map((l) => ({ start: l.startDate, end: l.endDate }))
    .sort((a, b) => a.start.localeCompare(b.start));
  await ctx.db.patch(toolId, { booked, status: availabilityFrom(booked), dueBack: booked[0]?.end });
}
