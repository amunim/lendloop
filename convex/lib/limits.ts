import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError } from "convex/values";
import { components } from "../_generated/api";
import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";

/**
 * Per-user limits on writes, checked inside the mutation after sign-in, so they hold whoever calls Convex.
 * Token buckets: a burst up to `capacity`, then `rate` per `period`. Generous for a person, tight for a script.
 * The bucket write is part of the mutation's transaction: a call that fails later (bad dates, not yours) costs nothing.
 */
const limiter = new RateLimiter(components.rateLimiter, {
  listing: { kind: "token bucket", rate: 30, period: HOUR, capacity: 10 }, // create, edit, delete a listing
  request: { kind: "token bucket", rate: 30, period: HOUR, capacity: 10 }, // ask to borrow
  answer: { kind: "token bucket", rate: 60, period: MINUTE, capacity: 30 }, // approve, decline, return, cancel, notes, admin actions
});

const WHAT = { listing: "listing changes", request: "borrow requests", answer: "actions" } as const;

export async function limit(ctx: MutationCtx, name: keyof typeof WHAT, userId: Id<"users">) {
  const { ok, retryAfter } = await limiter.limit(ctx, name, { key: userId });
  if (!ok) throw new ConvexError(`Too many ${WHAT[name]} in a short time. Try again in ${Math.max(1, Math.ceil(retryAfter / 1000))} s.`);
}
