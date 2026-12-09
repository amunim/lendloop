import { v } from "convex/values";
import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { WEBHOOK_MAX_ATTEMPTS, loanStatusV } from "./lib/constants";
import { signJwt } from "./lib/jwt";

/**
 * Sends one signed webhook to n8n. At-least-once: retried with exponential
 * backoff (5s, 10s, 20s, 40s). After the last attempt the failure is written
 * to automationEvents so it is visible in the app, never silent.
 * The body is { token }: a JWT (HS256, WEBHOOK_SIGNING_SECRET) whose claims are the payload, with jti = the event's
 * idempotency key and a 5-minute expiry. n8n verifies it with its JWT node and a credential, and answers 401 if not.
 */
export const dispatch = internalAction({
  args: {
    loanId: v.id("loans"),
    status: loanStatusV,
    recipient: v.union(v.literal("owner"), v.literal("borrower")),
    attempt: v.number(),
  },
  handler: async (ctx, args): Promise<void> => {
    const payload = await ctx.runQuery(internal.automation.buildPayload, {
      loanId: args.loanId,
      status: args.status,
      recipient: args.recipient,
    });
    if (!payload) return; // loan/user gone: nothing to tell anyone

    const failKey = `delivery:${payload.eventId}`;
    const url = process.env.N8N_WEBHOOK_URL;
    const secret = process.env.WEBHOOK_SIGNING_SECRET;
    if (!url || !secret) {
      await ctx.runMutation(internal.automation.recordEvent, {
        idempotencyKey: failKey,
        loanId: payload.loanId,
        kind: "delivery_failed",
        status: "failed",
        detail: "N8N_WEBHOOK_URL or WEBHOOK_SIGNING_SECRET is not set on Convex.",
      });
      return;
    }

    const body = JSON.stringify({ token: await signJwt(secret, { aud: "lendloop-n8n", jti: payload.eventId, ...payload }) });

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10_000);
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
      if (!res.ok) throw new Error(`n8n responded ${res.status}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (args.attempt + 1 < WEBHOOK_MAX_ATTEMPTS) {
        const delayMs = 5_000 * 2 ** args.attempt;
        await ctx.scheduler.runAfter(delayMs, internal.notify.dispatch, {
          ...args,
          attempt: args.attempt + 1,
        });
        return;
      }
      await ctx.runMutation(internal.automation.recordEvent, {
        idempotencyKey: failKey,
        loanId: payload.loanId,
        kind: "delivery_failed",
        status: "failed",
        detail: `Gave up after ${WEBHOOK_MAX_ATTEMPTS} attempts: ${message}`,
      });
    }
  },
});
