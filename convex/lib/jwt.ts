// HS256 JSON Web Tokens on Web Crypto (Convex's default runtime). Convex signs what it sends n8n with one secret
// and verifies what n8n sends back with another, so a token for one direction is useless in the other.
// n8n does the same with its built-in JWT node and two JWT credentials: no secret in workflow code or env.
const enc = new TextEncoder(), dec = new TextDecoder();
const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const hmacKey = (secret: string, use: "sign" | "verify") =>
  crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [use]);

export const TOKEN_TTL = 300; // seconds a signed request stays valid

export async function signJwt(secret: string, claims: Record<string, unknown>, ttl = TOKEN_TTL) {
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(enc.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const body = b64url(enc.encode(JSON.stringify({ ...claims, iat: now, exp: now + ttl })));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret, "sign"), enc.encode(`${head}.${body}`));
  return `${head}.${body}.${b64url(new Uint8Array(sig))}`;
}

/**
 * The claims of a valid token, else null: HS256 only (no "none", no algorithm swap), signature checked by
 * crypto.subtle.verify (constant time), issued at most 30 s in the future, not expired, and short-lived.
 */
export async function verifyJwt(secret: string, token: string, maxTtl = 15 * 60): Promise<Record<string, unknown> | null> {
  const [h, b, s, extra] = token.split(".");
  if (!h || !b || !s || extra !== undefined) return null;
  try {
    if (JSON.parse(dec.decode(unb64url(h))).alg !== "HS256") return null;
    if (!(await crypto.subtle.verify("HMAC", await hmacKey(secret, "verify"), unb64url(s), enc.encode(`${h}.${b}`)))) return null;
    const c = JSON.parse(dec.decode(unb64url(b)));
    const now = Math.floor(Date.now() / 1000);
    if (typeof c.exp !== "number" || typeof c.iat !== "number" || c.exp < now || c.iat > now + 30 || c.exp - c.iat > maxTtl) return null;
    return c;
  } catch {
    return null;
  }
}
