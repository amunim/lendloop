# Decision log

Every non-obvious choice in LendLoop: what was chosen, why, the trade-off, and the alternatives. Meant to be read before the code, so the overall flow is easy to review and change. Items marked **[open question]** are product calls that could reasonably go either way.

## 1. Authorization and roles

| # | Decision | Trade-off | Alternatives |
|---|---|---|---|
| 1.1 | **Roles live in our own Convex `users` table**, not in Clerk metadata. Admin is bootstrapped from `ADMIN_EMAILS` (verified emails only) the first time that person signs in. | Simple, testable, enforced where the data is. Cost: promoting/demoting admins means editing the table or env (no UI); changing `ADMIN_EMAILS` never demotes anyone. | Clerk `publicMetadata.role` surfaced via the JWT (one source of truth with Clerk, but you must customize the JWT template and trust claims); Clerk Organizations (heavier than this app needs). |
| 1.2 | **Client calls `users.store` after sign-in** to create/refresh the user row. | No webhook infrastructure; works locally. Cost: user row appears only after first app load; email changes/deletions in Clerk aren't propagated until next sign-in. | Clerk webhook → Convex HTTP action (more correct, needs a public URL + svix verification). |
| 1.3 | **Authorization is checked inside every Convex function** (`requireViewer`, ownership checks, `requireAdmin`). The UI hides buttons only as convenience. | Some duplication of checks. That's the point: a client can't bypass a check by calling the function directly. | Convex custom function wrappers / a policy layer (cleaner at scale, more abstraction than an MVP needs). |
| 1.4 | **Admins moderate, they don't act as users.** Admin can remove any listing, see all loans, mark Trusted Lender. Admin can't edit others' listings or approve/decline others' requests. | Least privilege and a smaller blast radius. Cost: an admin can't resolve a stuck request on someone's behalf. | Make admin a superuser for all actions (simpler, riskier). |
| 1.5 | **Only the tool's owner marks a loan returned** (not the borrower). | Prevents a borrower from "returning" something they still hold; the owner is the one who knows. Cost: if the owner is unresponsive the loan stays open/overdue. | Borrower marks returned + owner confirms (two-step); either party can mark it. **[open question]** |
| 1.6 | **Trusted Lender is a flag on the user**, set only by admin, shown as a badge on listings in the signed-in browse view. | Not shown on the public page (that page must expose name + category only). | Per-listing flag; automatic trust after N clean loans. **[open question]** |

## 2. Data model and rules

| # | Decision | Trade-off | Alternatives |
|---|---|---|---|
| 2.1 | **A "loan" is the request.** One `loans` table with status `requested → approved → returned`, or `declined` / `cancelled`. | One table is easy to reason about. A rejected-then-retried request is a new row. | Separate `requests` and `loans` tables (cleaner history, more joins). |
| 2.2 | **Availability is derived from loans, not stored on the tool.** `available` / `reserved` (approved, starts later) / `on_loan` (approved and started, not returned, even if overdue). | Never stale, no sync bugs. Cost: computed per tool on each list (fine at this scale; needs denormalization at thousands of tools). | A stored `status` field updated in mutations (faster reads, drift risk). |
| 2.3 | **Dates are `YYYY-MM-DD` strings, inclusive, max 30 days, start not in the past, no overlap with an approved loan.** Overlap is re-checked at approval time. | Simple and sortable as strings, and no timezone math on date-only data. | Timestamps (needs timezone handling); no max length. |
| 2.4 | **"Today" and overdue are computed in UTC.** | A loan can read as overdue up to ~a day early/late in some timezones. Documented as a production fix. | Per-neighborhood or per-borrower timezone. |
| 2.5 | **Owner delete is blocked while a loan is approved**; pending requests are cancelled. **Admin removal cancels everything open.** Borrowers get notified (via n8n) in both cases. | Protects an active borrower from a listing vanishing mid-loan. Cost: owners must mark returned first. | Hard delete always; soft-delete/archive flag (keeps history, more states). |
| 2.6 | **Loans keep a `toolName` snapshot** so history survives a deleted tool. | Slight duplication. | Soft-delete tools. |
| 2.7 | **Categories and conditions are fixed enums** (power tools, hand tools, garden, kitchen, camping, cleaning, other; new/good/fair/worn). | Clean filtering, validated server-side. Cost: adding a category is a code change. | Free-text or admin-managed categories. |

## 3. Public page and privacy

| # | Decision | Trade-off | Alternatives |
|---|---|---|---|
| 3.1 | The public page uses **one dedicated unauthenticated query** returning **name + category only**. Tools currently on loan are hidden ("available"). | Impossible to leak more from that endpoint by accident. | Reuse the authenticated list and strip fields in the UI (unsafe). |
| 3.2 | **Other users only ever see first names**, never emails. Emails exist only in the webhook payload to the person being notified. | A borrower and owner can't contact each other outside the app. See "gaps" below. | Show email/phone after approval (useful, more PII exposure). |

## 4. Automation design (Convex ↔ n8n)

| # | Decision | Trade-off | Alternatives |
|---|---|---|---|
| 4.1 | **Convex → n8n goes through a scheduled internal action**, queued in the same transaction as the status change. Failed deliveries retry 5× (5s, 10s, 20s, 40s) then get recorded as `delivery_failed`. | No phantom events (rollback = nothing sent); failures are visible. It's still "at least once", not guaranteed; a total n8n outage longer than ~75s plus retries loses the notification (but the failure is shown to admins). | A durable `outbox` table + cron reconciler (stronger guarantee, more code); n8n polling Convex instead of Convex pushing. |
| 4.2 | **HS256 JWTs both ways, one secret per direction.** Convex signs events (`aud: lendloop-n8n`, `jti` = event id); n8n verifies them with its JWT node. n8n signs every call back (`aud: lendloop-convex`, a `scope` per endpoint, the idempotency key inside the claims); Convex verifies with Web Crypto. 5-minute expiry; Convex rejects other algorithms, future `iat` and long-lived tokens. | A shared secret per direction: whoever verifies could also sign that direction. JWT is a standard format n8n supports without code. | Raw HMAC headers checked in a Code node (needs `crypto` and env access); asymmetric keys (EdDSA) so verifiers hold no signing secret. |
| 4.3 | **Payload minimisation:** event, tool name, dates, recipient first name + email, counterpart first name. Nothing else. | n8n can't build richer messages without a payload change. | Send IDs and let n8n fetch (extra round trip + extra credential scope). |
| 4.4 | **Claim before send.** Each notification and reminder has a natural key (`notif:<loan>:<status>:<recipient>`, `reminder:<loan>:<date>`, `error:<execution>`). n8n first calls `/automation/claim`; the serializable Convex mutation lets exactly one caller win (the analogue of `SELECT … FOR UPDATE SKIP LOCKED`), as a 60-second lease. The write-back marks the key sent; repeats answer "duplicate". | One extra round trip per message. A crash between sending and writing back can still re-send once the lease expires (at-least-once at the edge; no exactly-once without a transactional channel). | Dedupe in n8n static data (racy across executions, capped, lost on re-import); no dedupe (a Convex retry sends twice). |
| 4.5 | **Secrets in n8n JWT credentials**, not env vars; no Code node touches crypto or env (`N8N_BLOCK_ENV_ACCESS_IN_NODE=true`). | Two credentials to create after import. | Env vars read in Code nodes (broader permission). |
| 4.6 | **Notification channel is a logged mock** (by design for the MVP). | Nothing real is sent. The Code node is the swap point. | Email via SMTP/Resend, Slack or Discord node. |
| 4.7 | **Overdue reminder = once per loan per day**, fetched 50 at a time by cursor, at most 40 pages and 30 minutes a run. The endpoint skips loans already reminded today and the claim stops two runs reminding the same loan. | Past 2,000 overdue loans a day, the rest wait for the next run. | Reminder cadence (1/3/7 days), escalate to owner. **[open question]** |
| 4.8 | **Error workflow reports back to Convex** (`workflow_error`), shown in the admin panel. n8n HTTP nodes retry 3×. | You must set "Error workflow" per workflow in n8n settings after import (IDs aren't portable). | Email/Slack alert from the error workflow. |
| 4.9 | **Automation activity on each loan** (bonus) shows the last 5 events. | Visible to both parties; messages are intentionally generic ("delivered via mock log"). | Admin-only visibility. |

## 5. Frontend choices

| # | Decision | Trade-off | Alternatives |
|---|---|---|---|
| 5.1 | **Plain CSS, no UI library**, single `globals.css`. | Minimal and fast to read, no design system. | Tailwind + shadcn/ui (nicer defaults and consistency; more setup). |
| 5.2 | **Client components with Convex `useQuery`** (real-time) for all signed-in pages. | No SSR for signed-in data; instant live updates. | Server components with `preloadQuery` (better first paint, more plumbing). |
| 5.3 | **Separate routes** for Browse / My listings / My requests / Incoming requests / Admin. | | One page with tabs. |
| 5.4 | **Next 16 `proxy.ts`** (renamed middleware) protects every route except `/`. Clerk v7 uses `<Show when=…>` instead of `SignedIn/SignedOut`. | Newer APIs than most tutorials. Both were hit during the build and fixed. | Pin Next 15 / Clerk 6. |
| 5.5 | **Per-user rate limits in Convex mutations** (`@convex-dev/rate-limiter`, token buckets keyed by user id). | One more component; reads (queries) are not limited, as Convex queries are cached and reactive. | Limits in Next.js: signed-in calls never pass through it, and per-instance memory on serverless needs Redis to mean anything. |

## 6. Scope: deliberately not built

- Photos for tools. (Search, filters and cursor paging are server-side on every list.)
- In-app messaging / contact exchange between neighbors (see 3.2; notifications are one-way).
- Deposit/damage handling, ratings, reporting.
- Real email/Slack delivery; production-grade n8n hosting (see the README's "What to change for production").
- Automated tests in the repo (see "Verification" below for what was checked manually).

## 7. Verification (what's real vs. assumed)

Run against a **local anonymous Convex deployment**, with real function calls under different identities:
- ✅ `tsc` clean for app and `convex/`; `next build` succeeds (dummy Clerk keys).
- ✅ Role/ownership checks: borrow own tool, approve own request, edit/delete someone else's tool, admin-only queries, unauthenticated calls, double-approve, bad date ranges: all rejected with clear errors.
- ✅ Admin bootstrap works for a verified email and **not** for an unverified one.
- ✅ Public query returns only `{_id, name, category}`.
- ✅ HTTP endpoints: 401 for no token, the other direction's secret, a wrong scope or a long-lived token; 400 on bad claims; a duplicate write-back is a no-op; six simultaneous claims of one key have exactly one winner; the overdue endpoint pages and drops a loan once its reminder is recorded.
- ✅ The workflows imported into a running n8n 2.x: a real request and approval round trip, a replay answered "duplicate", forged and edited tokens refused with 401, and two overdue runs on one day sending one reminder per loan.
- ✅ A real Clerk sign-in and the browser UI, clicked through (see the README's verification list).

## 8. Things you may want to decide differently

1. Should the **borrower** also be able to mark returned (1.5)?
2. Should approved borrowers see the **owner's contact details** (3.2)? Without it, coordination happens outside the app.
3. Hard-delete vs soft-delete for listings (2.5/2.6).
4. How aggressive reminders should be and whether the owner is told (4.7).
5. Whether Trusted Lender should be visible on the public page (3.1 says no).
