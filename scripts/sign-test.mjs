// Checks the JWT scheme both sides use, with no network: Convex's signJwt/verifyJwt (convex/lib/jwt.ts) against an
// independent HS256 built on Node's crypto, the same algorithm n8n's JWT node runs (jsonwebtoken).
// Usage: npm run test:signing
import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import { signJwt, verifyJwt } from "../convex/lib/jwt.ts";

const secret = "test-secret", other = "other-secret";
const b64 = (s) => Buffer.from(s).toString("base64url");
const now = Math.floor(Date.now() / 1000);
// What n8n would send: HS256 signed by Node crypto.
const nodeSign = (claims, key = secret, alg = "HS256") => {
  const head = b64(JSON.stringify({ alg, typ: "JWT" })), body = b64(JSON.stringify(claims));
  return `${head}.${body}.${createHmac("sha256", key).update(`${head}.${body}`).digest("base64url")}`;
};
const claims = { aud: "lendloop-convex", scope: "event", idempotencyKey: "notif:abc:requested:owner", iat: now, exp: now + 300 };

// n8n -> Convex
assert.deepEqual(await verifyJwt(secret, nodeSign(claims)), claims, "a token n8n signs verifies in Convex");
assert.equal(await verifyJwt(other, nodeSign(claims)), null, "the other direction's secret is refused");
const [h, , s] = nodeSign(claims).split(".");
assert.equal(await verifyJwt(secret, `${h}.${b64(JSON.stringify({ ...claims, idempotencyKey: "notif:forged" }))}.${s}`), null, "changed claims are refused");
assert.equal(await verifyJwt(secret, nodeSign({ ...claims, iat: now - 900, exp: now - 600 })), null, "an expired token is refused");
assert.equal(await verifyJwt(secret, nodeSign({ ...claims, exp: now + 86400 })), null, "a long-lived token is refused");
assert.equal(await verifyJwt(secret, nodeSign(claims, secret, "none")), null, "another algorithm is refused");

// Convex -> n8n: the signature Convex makes is the one Node (and so n8n) computes.
const token = await signJwt(secret, { aud: "lendloop-n8n", jti: "loan:requested:owner" });
const [th, tb, ts] = token.split(".");
assert.equal(createHmac("sha256", secret).update(`${th}.${tb}`).digest("base64url"), ts, "Convex's signature matches Node's HS256");
assert.equal((await verifyJwt(secret, token)).jti, "loan:requested:owner");

console.log("JWT signing: all checks passed");
