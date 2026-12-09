# LendLoop

A neighbourhood tool-lending app. Neighbours list the tools in their shed, ask to borrow one for a date range, and the owner approves. n8n sends the notifications and a daily overdue reminder.

**Live:** [lendloop.amunim.me](https://lendloop.amunim.me) · **Stack:** Next.js 16 (App Router) · Clerk · Convex · n8n (self-hosted, Docker) · TypeScript · plain CSS

![Landing page](docs/screenshots/landing.jpg)

| Looking for | Where |
|---|---|
| Code structure | [Architecture](#architecture), code map below it |
| Security & data minimization | [Security and data-minimization decisions](#security-and-data-minimization-decisions) |
| UX | [How it works for a person](#how-it-works-for-a-person) |
| n8n integration, reliability, errors | [Architecture](#architecture), [Security](#security-and-data-minimization-decisions) (signing, claims, retries), `n8n/*.json` |
| Performance & scale | [Performance and scale](#performance-and-scale) |
| Local setup (docker-compose), env vars | [Local setup](#local-setup) |
| Production changes | [What to change for production](#what-to-change-for-production) |
| Every trade-off, with alternatives | [docs/DECISIONS.md](docs/DECISIONS.md) |

## Roles (enforced in Convex, not only the UI)

| Role | Can |
|---|---|
| User | Create, edit and delete **only their own** listings · request to borrow (never their own tool) · approve, decline and mark returned **only on their own tools** · cancel **only their own** requests · keep a private note per borrower |
| Admin | Everything a user can · see every loan, lender and listing · remove any listing (its open loans are cancelled) · approve, decline, return or cancel any open loan, recorded as "by an admin" · mark a lender Trusted Lender · see automation failures. Admins **can't edit** other people's listings |

Every check runs inside Convex functions, through the guards in `convex/lib/auth.ts`. Hiding a button is only cosmetics; a direct call is refused.

| Guard | Allows | Used by |
|---|---|---|
| `requireViewer` | Any signed-in user with a `users` row | every private query and mutation |
| `requireAdmin` | Admins only | admin lists, `loans.override`, `users.setTrustedLender` |
| `requireToolOwner` | The listing's owner, not admins | `tools.update` |
| `requireToolOwnerOrAdmin` | The owner or an admin | `tools.remove` |
| `requireLoanLender` | The owner of the borrowed tool | `loans.decide`, `loans.markReturned` |
| `requireLoanBorrower` | The borrower | `loans.cancel` |

- The caller comes only from `ctx.auth.getUserIdentity()` (Clerk's `convex` JWT), matched on `tokenIdentifier`. No function takes a user id as proof of who is calling.
- `role` and `trustedLender` are never self-assigned: admin comes only from `ADMIN_EMAILS` with a **verified** email, Trusted Lender only from an admin.
- Each guard loads the document and returns it with the viewer, so the check and the write use the same row in one transaction.

## How it works for a person

The app is built around one question per screen: *what needs me now?*

**1. Landing page: search first, like a booking site.** `/` is a static, pre-rendered HTML page (fast first paint, crawlable, title, description and Open Graph tags, no JavaScript needed to read it). One React island in the hero is a live search bar with the same segments as the in-app Browse: *Tool*, *Shelf*, *Condition*, *Dates* (a two-month range calendar). Typing shows matching tools from the real catalogue (name and shelf only). Picking one, or pressing Enter, goes to sign-in and then straight into Browse with the same filters filled in, so nothing typed is lost.

![Landing search](docs/screenshots/landing-search.png)

**2. First visit inside: an empty dashboard that points the way.** A new person has nothing to show yet, so the sidebar's **Browse** carries a **New items** badge in the brand colour: the one place to click first. A floating **Get started** pill with a progress ring opens a bottom sheet with three steps (list a tool, ask to borrow, answer a request), each ticked off from real data. Every empty list (My listings, My requests, Incoming requests) explains what lands there, how it gets there, and offers one way to start.

**3. Browse and borrow.** Every shelf, filterable by tool, shelf, condition and dates; a tool booked on those dates is hidden, an overdue one is never shown as free. Each row shows the lender (with a *Trusted Lender* mark) and live status: on the shelf, booked, overdue. A request takes dates and an optional note; overlaps are refused at request time and checked again at approval.

![Browse](docs/screenshots/browse.jpg)

**4. The dashboard shows what is relevant now.** A headline names the most urgent thing (*"The ladder is late back"*), four tiles count what waits for you, what is lent out, what you borrow and your tools. A bookings calendar shows each tool's loans as bars (out, overdue, booked, asked), with the most relevant tools first. *Needs your answer* lets you approve or decline in place; *Coming back* lists returns by date, late ones first. Each card holds at most ten rows and scrolls inside itself.

![Dashboard](docs/screenshots/dashboard.jpg)

**5. Every loan has its own record.** Opening a loan shows a dated timeline, written as sentences rather than status codes: the ask, the automatic date check, the approval with the owner's note, the return. Under it: the automation activity (each notification sent, signed) and a calendar with the loan's dates. Notes go to the other person only; a closed loan takes no new note.

![Loan record](docs/screenshots/loan-drawer.jpg)

**6. Lists that scale.** Incoming requests, My requests, My listings, Borrowers and Admin are tables searched, filtered, sorted and paged on the server, with drawers for detail. Sidebar counts show what is open.

**7. Admin.** Tabs for Loans, Lenders, Listings and Automation. Each drawer puts the admin's actions in labelled sections at the top (Trusted Lender, Remove listing, override a loan with a note) with a confirmation for anything destructive. An admin's step reads *"An admin declined this request"* in the loan's timeline.

![Admin](docs/screenshots/admin.jpg)

Also: notifications panel, real-time updates everywhere (Convex subscriptions), keyboard-usable menus and dialogs, responsive down to phone width, a read-only `/demo` with sample data.

## Features

| Area | What it does |
|---|---|
| Public | Static landing page with live tool search (name + category only, no owner data), sign-in |
| Signed-in users | List / edit / delete own tools (each with a short description) · request to borrow for a date range · approve or decline requests on own tools · mark a loan returned · an optional note with every request, answer, return and cancel, shown on the loan's dated timeline · a private note per borrower · browse all tools with availability, search and filters · every list searched, filtered and paged on the server |
| Automation (n8n) | (1) signed webhook on every request/status change → claim the event in Convex → notify the right person (mock log) → signed write-back. (2) daily schedule → page through overdue loans from Convex HTTP → claim each reminder → remind borrower → signed write-back. (3) error workflow → reports failures to the app, signed |
| Loan activity | Each loan shows its automation activity (every signed notification, reminder and failure) |

## Architecture

```mermaid
flowchart TB
  Browser["Browser<br/>Next.js 16 UI · Clerk session"]
  Vercel["Vercel<br/>Next.js app · static landing · cached public search"]
  Clerk["Clerk<br/>sign-in · JWT template convex"]

  subgraph Convex["Convex · backend"]
    Fns["Queries and mutations<br/>tools · loans · borrowers · users · admin"]
    Guard["Guards in lib/auth.ts<br/>roles · ownership · rate limits"]
    Sched["Scheduler and crons<br/>notify.dispatch · expire · availability"]
    HTTP["HTTP endpoints<br/>/automation/overdue · claim · events"]
    DB[("Database<br/>6 tables · indexes · search")]
  end

  subgraph N8N["n8n · automation"]
    WF1["WF1 Loan notifications<br/>verify JWT · claim · notify"]
    WF2["WF2 Overdue reminders<br/>daily 09:00 UTC"]
    WF3["WF3 Error handler"]
  end

  Browser --> Vercel
  Browser -->|JWT| Clerk
  Browser -->|"live queries + mutations (JWT)"| Fns
  Fns --- Guard
  Fns --> DB
  Fns -->|same transaction| Sched
  Sched -->|"signed webhook · retries 5s→40s"| WF1
  WF1 -->|signed claim + event| HTTP
  WF2 -->|"signed: overdue page, claim, event"| HTTP
  WF3 -->|workflow_error| HTTP
  HTTP --> DB
```

| Component | Responsibility |
| :--- | :--- |
| **Next.js (Vercel)** | UI only. Pages subscribe to Convex queries, so every screen updates live. The landing page is static, and its search calls one cached route that returns tool names and categories, nothing else. |
| **Clerk** | Sign-in. Its `convex` JWT template carries the user's identity and verified email to Convex. |
| **Convex functions** | Own every rule: roles, ownership, date checks, overlap at request and again at approval, rate limits. Each mutation is one transaction. |
| **Scheduler** | A status change schedules `notify.dispatch` in the same transaction, so a rolled-back change sends nothing. It retries 4 times with backoff, then records `delivery_failed` for admins. Daily crons expire unanswered requests and refresh tool availability. |
| **HTTP endpoints** | The only way n8n reaches Convex. Each request is a short-lived HS256 JWT, fails closed, and is scoped to what that workflow may do. |
| **n8n** | Verifies Convex's signature, claims the event so only one run sends it, sends the (mock) message and writes the result back under the same idempotency key. WF3 reports any failed run. |

## Lending lifecycle

```mermaid
flowchart TD
  Listed["Tool listed"]
  Requested["Requested<br/>dates checked: free, ≤ 30 days, not in the past"]
  Approved["Approved<br/>overlap checked again"]
  Overdue["Overdue<br/>past endDate · derived, not stored"]
  Returned["Returned"]
  Declined["Declined"]
  Cancelled["Cancelled"]
  Expired["Expired"]
  Notify["Signed notification<br/>to the other person"]
  Remind["Daily reminder<br/>once a day per loan"]

  Listed -->|borrower asks| Requested
  Requested -->|owner approves| Approved
  Requested -->|owner declines| Declined
  Requested -->|borrower cancels · listing deleted| Cancelled
  Requested -->|unanswered by pick-up day| Expired
  Approved -->|owner marks returned| Returned
  Approved -->|past end date| Overdue
  Overdue -->|owner marks returned| Returned
  Approved -->|admin removes listing| Cancelled
  Returned -->|back on the shelf| Listed
  Requested -.-> Notify
  Approved -.-> Notify
  Overdue -.-> Remind
```

| Entity | States | Notes |
| :--- | :--- | :--- |
| **Loan** | `requested` · `approved` · `returned` · `declined` · `cancelled` · `expired` | Each change appends a step: status, time and an optional note both sides see. An admin can move any open loan; the step says so. |
| **Tool** | `available` · `reserved` · `on_loan` | Derived from its approved bookings and kept in step by the mutations and a daily cron, so lists never read loans per tool. |
| **Automation event** | `pending` · `sent` · `failed` | One per idempotency key. A pending claim older than the lease may be taken again, so a crashed run doesn't lose the message. |

- **Only the owner answers and closes a loan; only the borrower cancels their request.** Admins override, and it is recorded as theirs.
- **Overdue is computed** from `endDate` (UTC), never stored, so it can't drift.
- **Loans keep snapshots** of the tool name, description and both first names, so history survives a deleted listing.

## Data model

```mermaid
erDiagram
  USERS ||--o{ TOOLS : owns
  USERS ||--o{ LOANS : "lends (ownerId)"
  USERS ||--o{ LOANS : "borrows (borrowerId)"
  TOOLS ||--o{ LOANS : "booked as"
  LOANS ||--o{ AUTOMATION_EVENTS : "notified / reminded"
  USERS ||--o{ TIES : "owner side"
  USERS ||--o{ TIES : "borrower side"
  USERS {
    string tokenIdentifier "Clerk issuer|subject"
    string role "user | admin"
    boolean trustedLender
  }
  TOOLS {
    id ownerId
    string category
    string condition
    string status "available | reserved | on_loan"
    array booked "approved date ranges"
  }
  LOANS {
    id toolId
    id ownerId
    id borrowerId
    string startDate "YYYY-MM-DD"
    string endDate "inclusive"
    string status
    array steps "status, at, note"
  }
  TIES {
    id ownerId
    id borrowerId
    string note "owner's private note"
    string standing "Reliable, Often late, New"
  }
  AUTOMATION_EVENTS {
    string idempotencyKey
    string kind "notification | reminder | delivery_failed | workflow_error"
    string status "pending | sent | failed"
  }
```

| Table | Purpose |
| :--- | :--- |
| `users` | One row per Clerk user, keyed by `tokenIdentifier`. `role` comes only from `ADMIN_EMAILS` with a verified email; `trustedLender` only from an admin. |
| `tools` | A listing. `booked` and `status` mirror its approved loans so Browse and the calendar need no extra reads. |
| `loans` | A request for a date range and its whole history (`steps`). `ownerId` is copied from the tool, so Incoming is one index lookup. |
| `ties` | One row per owner–borrower pair: loans, on-time and late counts, the owner's private note. Feeds Borrowers. |
| `counters` | Exact totals for every list and filter, kept in the same transaction as the write, so counts never scan. Not drawn: it relates to nothing. |
| `automationEvents` | What n8n did for a loan, unique per `idempotencyKey`, so a retry can't record or send twice. |

### Project structure

```
app/                        Next.js routes (UI only; no backend logic)
  (landing)                 public/index.html, a static page; its tool search is bundled to public/assets/find.js
  demo/                     public demo of the dashboard on a snapshot
  sign-in/                  Clerk sign-in
  (app)/<page>/             signed-in pages: dashboard, incoming, my-requests, my-listings,
                            borrowers, tools (Browse), admin
    page.tsx                reads the data, lays the page out
    _components/            parts only this page uses (private folder, never a route)
    _lib/                   this page's logic: dashboard summary, a borrower's history
  api/public-tools/         cached public search for the landing page
components/
  ui/                       UI kit, one file per part, no data of its own: Timeline,
                            ActivityList, TablePage, Facts, Person, status chips, Drawer,
                            Select, Calendar, Pager
  LoanBoard, LoanThread,    shared parts that know loans and tools
  ToolDrawerHead, charts,
  ToolForm, RequestForm
lib/                        plain helpers: dates.ts (wording of dates), loans.ts (states), format.ts
convex/
  schema.ts                 users, tools, loans, ties, counters, automationEvents
  lib/auth.ts               requireViewer / requireAdmin / ownership guards
  lib/writes.ts             every loan insert and status change, with counters, borrower rows
                            and the step log in the same transaction
  lib/limits.ts             per-user rate limits (Convex tables, no Redis)
  tools.ts loans.ts         listings, borrow requests and their lifecycle
  users.ts borrowers.ts     profile sync, roles, Trusted Lender, per-borrower notes
  notify.ts                 signed webhook to n8n with retries
  automation.ts http.ts     payload builder, overdue query, claim, idempotent recordEvent;
                            signed HTTP endpoints n8n calls (fail-closed)
  lib/jwt.ts                HS256 sign/verify (Web Crypto)
  crons.ts                  scheduled jobs
  migrations.ts             backfill: rebuilds derived data after a schema change
  seed.ts                   sample accounts and every loan state (internal, CLI only)
n8n/                        exported workflows: notifications, overdue reminders, error handler
docker-compose.yml          n8n (+ optional tunnel)
scripts/                    landing search bundle, signing self-test
docs/                       DECISIONS.md (design decisions and trade-offs), MANUAL-TESTS.md,
                            screenshots
proxy.ts                    Clerk route protection (Next.js 16's middleware)
```

## Local setup

Prereqs: Node 20+, Docker (for n8n), free Clerk and Convex accounts.

1. **Install:** `npm install`
2. **Clerk:** create an application. In *JWT Templates* create a template named **`convex`** (use the Convex preset). Copy the publishable and secret keys and the template's **Issuer** URL.
3. **Convex:** `npx convex dev` (log in, create a project; it writes `NEXT_PUBLIC_CONVEX_URL` to `.env.local` and generates `convex/_generated`). Keep it running.
4. **Env files:** `cp .env.example .env.local`, then fill in the Clerk keys.
5. **Convex env vars** (see the table below):
   ```bash
   npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<your>.clerk.accounts.dev
   npx convex env set ADMIN_EMAILS you@example.com
   npx convex env set WEBHOOK_SIGNING_SECRET $(openssl rand -hex 32)     # Convex signs, n8n verifies
   npx convex env set AUTOMATION_SIGNING_SECRET $(openssl rand -hex 32)  # n8n signs, Convex verifies
   npx convex env set N8N_WEBHOOK_URL https://<public-n8n>/webhook/lendloop-loan-event
   ```
6. **n8n:** `cp n8n/.env.example n8n/.env`; set `N8N_ENCRYPTION_KEY` (and `N8N_PUBLIC_URL` if tunnelled). Then `docker compose up -d` and open http://localhost:5678.
   - Convex runs in the cloud, so it can't reach `localhost`. For dev run a tunnel (`docker compose --profile tunnel up cloudflared`, or ngrok) and use that URL for `N8N_PUBLIC_URL` and the Convex `N8N_WEBHOOK_URL`.
7. **Import workflows** (`n8n/01…03.json`) via *Workflows → Import*, and replace `https://YOUR-DEPLOYMENT.convex.site` in the HTTP Request nodes with your deployment's `.convex.site` URL. Create two **JWT** credentials (key type *Passphrase*, algorithm *HS256*): `LendLoop: verify from Convex` with `WEBHOOK_SIGNING_SECRET`, and `LendLoop: sign for Convex` with `AUTOMATION_SIGNING_SECRET`; select them on the JWT nodes. In workflows 1 and 2 → *Settings → Error workflow* → pick *LendLoop - Error handler*. **Activate** all three.
   After upgrading an existing deployment, run `npx convex run migrations:backfill` once.
8. **Run the app:** `npm run dev` → http://localhost:3000. Sign in with an email listed in `ADMIN_EMAILS` to get the admin role.

### Environment variables

| Where | Name | Purpose |
|---|---|---|
| `.env.local` | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Clerk |
| `.env.local` | `NEXT_PUBLIC_CONVEX_URL` | set by `convex dev` |
| Convex env | `CLERK_JWT_ISSUER_DOMAIN` | trust Clerk JWTs |
| Convex env | `ADMIN_EMAILS` | verified emails that become admin on first sign-in |
| Convex env | `N8N_WEBHOOK_URL`, `WEBHOOK_SIGNING_SECRET` | outgoing signed webhook |
| Convex env | `AUTOMATION_SIGNING_SECRET` | verifies the JWTs n8n sends to `/automation/*` |
| `n8n/.env` | `N8N_ENCRYPTION_KEY`, `N8N_PUBLIC_URL` | credential encryption + public webhook URL |
| n8n credential | JWT `LendLoop: verify from Convex` (= `WEBHOOK_SIGNING_SECRET`) | verifies incoming events |
| n8n credential | JWT `LendLoop: sign for Convex` (= `AUTOMATION_SIGNING_SECRET`) | signs claims, write-backs and the overdue fetch |

### Quick checks

- `npm run typecheck`
- `npm run test:signing`: proves the Convex JWT code (Web Crypto) agrees with an independent HS256 implementation (Node crypto), and rejects tampered, expired and wrong-algorithm tokens.
- Try it: sign in, list a tool, sign in as a second user (another browser profile), request it, then approve it as the owner. n8n's execution log shows the `[LendLoop mock notification]` lines and the loan card shows "Automation activity".
- Overdue demo: approve a loan with a past end date is blocked by validation, so edit the loan's `endDate` in the Convex dashboard, then run workflow 2 manually.

## Security and data-minimization decisions

- **RBAC lives in Convex, not the UI.** Every mutation calls `requireViewer`; ownership is checked per document; admin-only functions call `requireAdmin`. Hiding a button is cosmetics; calling the function directly is rejected.
- **Writes are rate limited per user, in Convex.** Signed-in traffic goes from the browser straight to Convex, so the limits live there (`convex/lib/limits.ts`, the official `@convex-dev/rate-limiter` component; its buckets are Convex tables, no Redis). Token buckets: listing changes 10 at once then 30/hour, borrow requests 10 then 30/hour, other actions (answer, return, cancel, notes, admin) 30 then 60/minute. A refused call says when to try again; a call that fails for another reason costs nothing (the bucket write rolls back with it). The public search and catalogue (`/api/public-tools`) are cached instead.
- **Roles can't be self-assigned.** `role` and `trustedLender` are only written by `users.store` (admin bootstrap from `ADMIN_EMAILS`, **verified emails only**) and `setTrustedLender` (admin-only). No client-supplied role is ever trusted.
- **The public surface is two queries** (`tools.listPublic`, `tools.searchPublic`) returning name + category, nothing else; a search that matches only an owner's name returns nothing.
- **Emails never reach other users' browsers.** Loan views return first names only. Emails exist only in the n8n webhook payload (the recipient's own address, needed to notify them).
- **Webhook payloads are minimal:** event, tool name, dates, recipient first name + email, counterpart first name. No descriptions, ids of other users, or counterpart contact info.
- **Everything between Convex and n8n is signed, both ways.** Each message is an HS256 JWT with a 5-minute expiry. The two directions use separate secrets, and each token carries an audience (`lendloop-n8n` / `lendloop-convex`) and a scope (`overdue`, `claim`, `event`), so a token for one endpoint is refused by another and a leaked n8n-side secret can't forge events *to* n8n. The idempotency key is inside the signed claims, so it can't be swapped. Convex verifies only HS256, rejects tokens issued in the future or living longer than 15 minutes, and fails closed when its secret is unset.
- **No secret in a Code node.** n8n verifies and signs with its built-in JWT node and two JWT credentials, so Code nodes need neither `crypto` nor env access (`N8N_BLOCK_ENV_ACCESS_IN_NODE` can stay on).
- **Sent at most once, even with overlapping runs.** Before sending, n8n claims the event's idempotency key (`notif:<loan>:<status>:<recipient>`, `reminder:<loan>:<date>`). Convex mutations are serializable transactions, so of any number of simultaneous claims exactly one wins: the Convex analogue of `SELECT … FOR UPDATE SKIP LOCKED`. A claim is a 60-second lease: if the claiming execution dies, a later delivery can take it over. A key already marked sent answers "duplicate" and nothing is sent again.
- **Overdue runs are paged and bounded:** 50 loans a page by cursor, at most 40 pages (2,000 loans) and 30 minutes a run, so one run can't overlap the next; whatever is left is picked up the next day, and the per-reminder claim keeps a rerun from reminding anyone twice.
- **Secrets** live in Convex env and n8n credentials (encrypted by n8n). The exported workflow JSON contains no secrets, only the credential *names*.
- **Notes stay between the two people on a loan** (or private to the owner, for borrower notes) and are never put in webhook payloads.
- **Failures are never silent:** Convex retries delivery 5× with backoff, then records `delivery_failed` (shown to admins); n8n retries HTTP nodes 3× and the error workflow reports failures back into the app.

## Performance and scale

- **Every list is server-side:** search indexes, filters, sorting and cursor paging in Convex; the browser never downloads a whole table.
- **Exact totals without scans:** a `counters` table is updated in the same transaction as each write, so "24 in all" and the sidebar counts are one read.
- **Denormalised where it pays:** one row per owner–borrower pair (`ties`) for the Borrowers page; `searchText` on tools and loans for one search index; each person read once per query, not once per row.
- **Static landing page:** pre-rendered HTML; the search island is bundled separately (esbuild) and the public search API is cached (`Cache-Control: public, max-age=30`).
- **Rate limits per user on every write** (Convex rate-limiter component, no Redis): listings 10 then 30/hour, requests 10 then 30/hour, other actions 30 then 60/minute.
- **Bounded automation:** overdue reminders are paged (50 a page, at most 40 pages a run), every reminder claimed once, so reruns and overlapping runs are safe.

## What to change for production

1. **Real notification channel** (email via SES/Resend/Postmark, or Slack) replacing the mock node; add unsubscribe/consent handling and put the email address behind a channel preference.
2. **n8n hosting:** run behind HTTPS with a stable hostname (no tunnel), pin the image version, use Postgres for n8n, queue mode if volume grows, and back up the encryption key.
3. **Secret management & rotation:** rotate `WEBHOOK_SIGNING_SECRET` / `AUTOMATION_SIGNING_SECRET` (add a `kid` header and accept two keys during rotation); consider asymmetric keys (EdDSA) so the verifier holds no signing secret; separate dev/prod Convex and Clerk instances.
4. **Durable outbox:** webhook delivery is "schedule an action, retry with backoff". For stronger guarantees add an `outbox` table with a reconciler cron so nothing is lost if every retry fails.
5. **Clerk ↔ Convex user sync** via Clerk webhooks (deletes, email changes) instead of the sign-in-time `users.store`; handle account deletion/GDPR erasure (loans, events).
6. **Timezones:** "today" and overdue are computed in UTC; store a neighborhood timezone and compute overdue per borrower.
7. **Abuse:** per-user write limits are in (above); add input moderation, and a per-IP limit on the public search at the edge (Vercel Firewall) if it is ever hammered. Shard the hot `all:*` counters if writes ever contend; batch `migrations:backfill` past a few thousand loans.
8. **Tests & CI:** convex-test unit tests for RBAC paths, Playwright for the happy path, workflow JSON validation in CI, and dependency/secret scanning.
9. **Observability:** alerts on `delivery_failed` / `workflow_error`, structured logs, n8n execution retention policy.
10. **Admin model:** move from env-based bootstrap to an audited role-management flow; consider least-privilege admin (they can remove listings but not impersonate).

## What has and hasn't been verified

- ✅ TypeScript typecheck for the app and `convex/` (see `npm run typecheck`).
- ✅ Signing scheme cross-check (`npm run test:signing`).
- ✅ Server-side lists: every list page (Incoming requests, My requests, My listings, Browse, Borrowers, Admin) queried as a real user with search, filters, totals and cursor paging.
- ✅ n8n workflow JSON parses and contains no secrets.
- ✅ Run end to end locally: real Clerk sign-in (admin bootstrapped from a verified email), a local Convex deployment, and the three workflows imported into a running n8n (2.x, Docker). The step-by-step plan is in [docs/MANUAL-TESTS.md](docs/MANUAL-TESTS.md).
- ✅ Every server rule exercised as real identities: roles and admin-only queries, listing validation and ownership, date rules (past start, end before start, over 30 days, malformed), duplicate and overlapping requests (at request time and again at approval), approve/decline/cancel/return permissions, delete blocked while on loan, pending requests cancelled on delete, admin removal cancelling open loans, Trusted Lender, and the public feed exposing name + category only.
- ✅ Webhook round trip: a request and an approval (with a note) each produced one signed delivery, a claim, the mock notification and a signed write-back, shown in the loan's activity.
- ✅ Security paths: a token signed with the wrong secret, an edited token, or no token → 401 at n8n; at Convex, no token, the other direction's secret, a token for another scope, and a day-long token → 401. A replayed event is answered "duplicate" and sends nothing; six simultaneous claims of one key → exactly one winner.
- ✅ Failure paths: with n8n stopped, delivery is retried 4 times and then recorded as `delivery_failed`; a failing write-back triggers the error workflow, which records a `workflow_error`; both show in Admin.
- ✅ Overdue reminders (paged workflow): one reminder per overdue loan, none on a second run the same day.
- ⚠️ Not covered by automated tests: everything above was run by hand or by scripts against the local stack. There is no test suite or CI yet (see "What to change for production").
