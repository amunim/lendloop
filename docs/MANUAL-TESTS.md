# Manual test plan

Run against the local stack (`npm run dev`, `npx convex dev`, n8n on `localhost:5678`). Use two browsers or browser profiles: **A** is the admin account (its email is in `ADMIN_EMAILS`), **B** is any other account. Each step lists what to do and what you should see.

Demo neighbours (Omar, Sara, Priya, Jo, Rae) already have tools and loans in the local database, so lists are not empty.

## 1. Public page (signed out)

| # | Do | Expect |
|---|---|---|
| 1.1 | Open `/` in a private window. | Landing page loads; tagline, sign-in button. |
| 1.2 | Scroll to "Questions"; look at the "Available now" panel. | Counts per shelf; opening a shelf shows tool **names only**. No owner, email or dates anywhere. Tools on loan are not listed. |
| 1.3 | Type "drill" in the shelf search. | Only matching tools stay, with the match highlighted. |
| 1.4 | Open `/api/public-tools` directly. | JSON with `name` and `category` only. |
| 1.5 | Open `/dashboard`, `/incoming` or `/admin` signed out. | Redirected to Clerk sign-in. |

## 2. Sign-in and roles

| # | Do | Expect |
|---|---|---|
| 2.1 | Sign in as A. | Lands in the app; sidebar foot shows your name with an **Admin** chip; sidebar has an Admin link. |
| 2.2 | Sign in as B (other profile, new Clerk account). | Sidebar foot says "Neighbour"; no Admin link. |
| 2.3 | As B, open `/admin` by URL. | "Admins only." Admin data never loads (the server rejects the queries). |

## 3. My listings (owner)

| # | Do | Expect |
|---|---|---|
| 3.1 | As B, My listings → "List a tool": name, category, condition, description → List tool. | Appears in My listings and on its shelf in Browse, and on the public shelf within 20 s. |
| 3.2 | Edit it (change name or condition) → Save. | Change shows everywhere. |
| 3.3 | Try an empty name or a 600-character description. | Rejected with a message (validated on the server). |
| 3.4 | Delete a tool that has a pending request. | Tool gone; the pending request becomes **Cancelled** and the borrower is notified. |
| 3.5 | Try to delete a tool with an approved loan. | Blocked with a message: mark it returned first. |

## 4. Borrowing (two users)

| # | Do | Expect |
|---|---|---|
| 4.1 | As A, Browse → pick B's tool → choose dates → Send request. | "Request sent"; it shows under My requests as **Requested**. |
| 4.2 | Request a start date in the past, an end before the start, or more than 30 days. | Each rejected with a clear message. |
| 4.3 | Request your own tool. | Not offered ("This is your listing"); the server refuses it too. |
| 4.4 | As B, open Incoming requests. | A's request highlighted, Requested chip; Overview shows it under "Needs your answer". |
| 4.5 | n8n → Executions of **[LendLoop] Loan notifications**. | One run for the request: token verified → claim won → mock notification to B → signed write-back → 200. |
| 4.6 | As B, Approve. | Status **Approved** for both users; a second n8n run notifies A; the request detail shows "Automation activity" with two "Message sent" rows. |
| 4.7 | As A, request the same tool for overlapping dates. | Rejected: dates overlap an approved loan. |
| 4.8 | Make two pending requests for the same days (A and a third account, or before approving), approve one, then try to approve the other. | Second approval refused (overlap re-checked at approval). |
| 4.9 | As B, Decline a different request. | **Declined** for the borrower, notification sent. |
| 4.10 | As A, Cancel a pending request under My requests. | **Cancelled**, owner notified. |
| 4.11 | As B, Mark returned on the approved loan. | **Returned**; the tool is Available again in Browse and on the public shelf. |
| 4.12 | Browse: filter by a shelf in the sidebar. | Only that category; each tool shows Available / Reserved / On loan. |

## 5. Admin

| # | Do | Expect |
|---|---|---|
| 5.1 | As A, Admin → Loans. | Every loan in the system, any owner or borrower. |
| 5.2 | Lenders and listings → Trust on B. | B's tools show a **Trusted Lender** chip in Browse (signed in only, never on the public page). |
| 5.3 | Remove one of B's listings that has an approved loan. | Removed; its open loans become Cancelled; borrower notified. |
| 5.4 | Check that admin can't approve or decline someone else's request. | No buttons for it; the server refuses it too. |

## 6. Overdue reminders (n8n schedule)

| # | Do | Expect |
|---|---|---|
| 6.1 | n8n → **[LendLoop] Overdue reminders** → Execute workflow. | One reminder per overdue loan (demo: Rae's pressure washer from A, Sara's hammer drill); each shows "Reminder sent" in the loan's activity. Overview shows the late return in red. |
| 6.2 | Execute it again the same day. | No new reminders (already reminded today). |
| 6.3 | Workflow settings. | Timezone UTC; schedule 09:00 daily. |

## 7. Webhook security and failure handling

| # | Do | Expect |
|---|---|---|
| 7.1 | `curl -X POST localhost:5678/webhook/lendloop-loan-event -H "content-type: application/json" -d "{}"` | **401** invalid token. |
| 7.2 | Resend a correctly signed event (same `jti`). | 200, but marked duplicate: no second notification, no second activity row. |
| 7.3 | `curl localhost:3211/automation/overdue` without a signed token. | **401**. |
| 7.4 | Stop n8n (`docker stop infra-n8n-1`), approve a request, wait ~80 s, start n8n again. | After 5 attempts the loan shows **Message failed** in its activity and Admin lists it under automation problems. |
| 7.5 | Make a workflow throw (e.g. temporarily break the write-back URL), run it. | **[LendLoop] Error handler** posts a `workflow_error`; it appears under Admin's automation problems. |

## 8. Deliverables check

- Repo has the source, `docker-compose.yml`, and the three exported workflows in `n8n/`.
- README covers local setup, env vars, architecture, security and data-minimization decisions, and "what to change for production".
