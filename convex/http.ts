import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { ConvexError, v, type Infer } from "convex/values";
import { eventArgs } from "./automation";
import { verifyJwt } from "./lib/jwt";

const eventObject = v.object(eventArgs);
const http = httpRouter();

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

/**
 * Every call from n8n is a JWT signed with AUTOMATION_SIGNING_SECRET (n8n's JWT node, from a credential), sent as
 * a bearer token. Its claims are the request: what to claim or record, idempotency key included, so nothing that
 * matters travels unsigned. The scope claim must match the endpoint, so a token for one call can't be used for another.
 */
async function signed(req: Request, scope: "overdue" | "claim" | "event") {
  const secret = process.env.AUTOMATION_SIGNING_SECRET;
  if (!secret) return null; // fail closed
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  const c = await verifyJwt(secret, token);
  return c && c.aud === "lendloop-convex" && c.scope === scope ? c : null;
}

// n8n daily workflow: one page of borrowers who need a reminder; n8n follows continueCursor until isDone.
http.route({
  path: "/automation/overdue",
  method: "GET",
  handler: httpAction(async (ctx, req) => {
    if (!(await signed(req, "overdue"))) return json({ error: "unauthorized" }, 401);
    const cursor = new URL(req.url).searchParams.get("cursor") || null; // unsigned is fine: it only pages a read
    return json(await ctx.runQuery(internal.automation.overdue, { cursor }));
  }),
});

// n8n, before sending anything: claim the message's idempotency key. Only the winner sends.
http.route({
  path: "/automation/claim",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const c = await signed(req, "claim");
    if (!c) return json({ error: "unauthorized" }, 401);
    try {
      const { idempotencyKey, kind, loanId } = c as { idempotencyKey: string; kind: "notification" | "reminder"; loanId?: string };
      return json(await ctx.runMutation(internal.automation.claim, { idempotencyKey, kind, loanId }));
    } catch (err) {
      return json({ error: err instanceof ConvexError ? err.data : "invalid claim" }, 400);
    }
  }),
});

// n8n write-back (notification sent / reminder sent / workflow error).
http.route({
  path: "/automation/events",
  method: "POST",
  handler: httpAction(async (ctx, req) => {
    const c = await signed(req, "event");
    if (!c) return json({ error: "unauthorized" }, 401);
    if (c.kind === "delivery_failed") return json({ error: "invalid event" }, 400); // Convex's own record, never n8n's
    const { idempotencyKey, loanId, kind, status, detail } = c;
    try {
      // recordEvent's args validator is the schema for these claims; bad fields throw.
      const result = await ctx.runMutation(internal.automation.recordEvent, {
        idempotencyKey, loanId, kind, status, detail,
      } as Infer<typeof eventObject>);
      return json({ ok: true, ...result });
    } catch (err) {
      return json({ error: err instanceof ConvexError ? err.data : "invalid event" }, 400);
    }
  }),
});

export default http;
