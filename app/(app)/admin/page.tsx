"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import Loading from "../loading";
import LoanBoard from "@/components/LoanBoard";
import { stamp, When, avail, Avatar, CatIcon, Confirm, Drawer, DrawerHead, FindBar, Icon, PageIcon, Status, age, useServerPage, when, type Ask } from "@/components/ui";
import { CATEGORY_LABELS, errorMessage } from "@/lib/format";

type View = "loans" | "lenders" | "listings" | "automation";
type Cat = keyof typeof CATEGORY_LABELS;
const LENDER_COLS = "24px minmax(0, 1.6fr) minmax(0, 1fr) 130px 16px";
const LISTING_COLS = "32px minmax(0, 1.8fr) minmax(0, 1fr) minmax(0, 1fr) 150px 16px";
const PROBLEM_COLS = "32px minmax(0, 1fr) minmax(0, 2.4fr) 70px 80px 16px";
const PAGE = 12;
const KIND: Record<string, string> = { delivery_failed: "Delivery failed", workflow_error: "Workflow error" };

export default function Admin() {
  const me = useQuery(api.users.me);
  const isAdmin = me?.role === "admin";
  // Queries are skipped for non-admins; the server rejects them anyway.
  const [view, setView] = useState<View>("loans");
  const [q, setQ] = useState("");
  // Only the open tab reads, one page at a time; Convex searches and pages.
  const on = (v: View) => (isAdmin && view === v ? { q: q.trim() || undefined } : "skip");
  const lenders = useServerPage(api.users.lenders, on("lenders"), PAGE);
  const tools = useServerPage(api.tools.all, on("listings"), PAGE);
  const problems = useServerPage(api.automation.problems, on("automation"), PAGE);
  const recent = useQuery(api.automation.recent, isAdmin ? {} : "skip");
  const setTrusted = useMutation(api.users.setTrustedLender);
  const remove = useMutation(api.tools.remove);
  const override = useMutation(api.loans.override);
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [ask, setAsk] = useState<Ask | null>(null);
  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    try { await fn(); } catch (e) { setError(errorMessage(e)); }
  };

  if (me === undefined) return <Loading />;
  if (!isAdmin) return <p className="state error">Admins only.</p>;

  const go = (v: View) => { setView(v); setPicked(null); setError(""); setQ(""); };
  const tabs = (
    <div className="tabs" role="tablist" aria-label="Admin view">
      {([["loans", "Loans"], ["lenders", "Lenders"], ["listings", "Listings"], ["automation", "Automation"]] as const).map(([v, label]) => (
        <button key={v} role="tab" aria-selected={view === v} onClick={() => go(v)}>
          {label}{v === "automation" && !!recent?.failed && <em className="hot">{recent.failed}</em>}
        </button>
      ))}
    </div>
  );
  if (view === "loans") return (
    <LoanBoard icon={<PageIcon name="shield" />} title="Every loan" note="All requests on the street, newest first." side="admin" empty="No loans yet." tabs={tabs} error={error}
      actions={(l, note) => {
        // admin override: the same moves as owner and borrower, recorded as an admin's
        const act = (action: "approve" | "decline" | "return" | "cancel") => () => run(() => override({ loanId: l._id as Id<"loans">, action, note }));
        if (l.status === "requested") return <>
          <button className="primary" onClick={act("approve")}>Approve</button>
          <button onClick={act("decline")}>Decline</button>
          <button className="danger" onClick={act("cancel")}>Cancel request</button>
        </>;
        if (l.status === "approved") return <>
          <button className="primary" onClick={act("return")}>Mark returned</button>
          <button className="danger" onClick={act("cancel")}>Cancel loan</button>
        </>;
        return null;
      }} />
  );
  const current = view === "lenders" ? lenders : view === "listings" ? tools : problems;
  if (!current.data) return <Loading />;

  const close = () => setPicked(null);
  // One page shape for every admin list: head with tabs, a search box, column labels, a page of rows that open a drawer.
  const page = (cols: string, title: string, note: ReactNode, labels: string[], rows: ReactNode[], empty: string, count: number, drawer: ReactNode, label: string, placeholder: string) => {
    return (
    <div className="table" style={{ "--cols": cols } as React.CSSProperties}>
      <div className="head"><PageIcon name="shield" /><div><h1>{title}</h1><p>{note}</p></div>{tabs}</div>
      {error && !picked && <p className="error state">{error}</p>}
      {count === 0 ? <p className="empty">{empty}</p> : <>
        <FindBar q={q} onQ={setQ} placeholder={placeholder} onClear={q ? () => setQ("") : undefined} />
        <div className="cols" aria-hidden="true">{labels.map((l, i) => <span key={i}>{l}</span>)}</div>
        <ul className="rows">{rows}</ul>
        {current.pager}
      </>}
      <Drawer open={!!drawer} onClose={close} label={label}>{drawer}</Drawer>
      <Confirm ask={ask} onClose={() => setAsk(null)} />
    </div>
    );
  };
  const row = (id: string, cells: ReactNode) => (
    <li key={id}><button type="button" className="row" onClick={() => setPicked(id)} aria-haspopup="dialog">
      {cells}<span className="go opt"><Icon name="chevron" /></span>
    </button></li>
  );
  // Trust is set here and in the Listings drawer: the badge shows on every shelf the lender is on
  const trustCard = (userId: string, name: string, trusted: boolean) => (
    <section className="admin-act">
      <div><h3>{trusted ? `${name} is a Trusted Lender` : "Trusted Lender"}</h3>
        <p className="muted">{trusted ? "Their tools carry the Trusted Lender badge on every shelf." : `Give ${name}'s tools the Trusted Lender badge on every shelf, so borrowers know they're reliable.`}</p></div>
      <button className={trusted ? "" : "primary"} onClick={() => run(() => setTrusted({ userId: userId as Id<"users">, trusted: !trusted }))}>
        <Icon name="shield" />{trusted ? "Remove trust" : "Mark as Trusted Lender"}
      </button>
    </section>
  );
  const trustChip = (t: boolean) => t ? <Status kind="accent">Trusted Lender</Status> : <Status kind="plain">Neighbour</Status>;

  if (view === "lenders") {
    const L = lenders.data!.page;
    const u = L.find((l) => l._id === picked);
    return page(LENDER_COLS, "Lenders", <>Neighbours with a tool on a shelf. {lenders.data!.total !== null && <span className="count">{lenders.data!.total} {q ? "match" : "in all"}</span>}</>,
      ["", "Lender", "Listings", "Trust", ""],
      L.map((l) => row(l._id, <>
        <Avatar name={l.name} />
        <span className="cell"><b>{l.name}</b><small>{l.tools.map((t) => t.name).join(", ")}</small></span>
        <span className="muted opt">{l.listings} listing{l.listings === 1 ? "" : "s"}</span>
        {trustChip(l.trustedLender)}
      </>)),
      "Nobody has listed a tool yet.", q ? 1 : L.length,
      u && <>
        <DrawerHead icon={<Avatar name={u.name} lg />} title={u.name} sub={`${u.listings} listing${u.listings === 1 ? "" : "s"}`} side={trustChip(u.trustedLender)} onClose={close} />
        <div className="drawer__main">
          {trustCard(u._id, u.name, u.trustedLender)}
          {error && <p className="error">{error}</p>}
          <section><h3>On the shelf</h3>
            <ul className="rows">{u.tools.map((t) => (
              <li key={t._id}><div className="row static"><CatIcon cat={t.category as Cat} /><span className="cell"><b>{t.name}</b><small>{CATEGORY_LABELS[t.category as Cat]}</small></span></div></li>
            ))}</ul>
          </section>
        </div>
      </>, u ? u.name : "Lender", "Name or tool…");
  }

  if (view === "listings") {
    const T = tools.data!.page;
    const t = T.find((x) => x._id === picked);
    return page(LISTING_COLS, "Listings", <>Every tool on every shelf. {tools.data!.total !== null && <span className="count">{tools.data!.total} {q ? "match" : "in all"}</span>}</>,
      ["", "Tool", "Shelf", "Lender", "Status", ""],
      T.map((x) => row(x._id, <>
        <CatIcon cat={x.category} />
        <span className="cell"><b>{x.name}</b><small>{x.description}</small></span>
        <span className="muted opt">{CATEGORY_LABELS[x.category]}</span>
        <span className="who opt"><Avatar name={x.ownerName} /><span className="cell"><b>{x.ownerName}</b>{x.ownerTrusted && <small className="trusted"><Icon name="shield" />Trusted Lender</small>}</span></span>
        <Status kind={avail(x)[1]}>{avail(x)[0]}</Status>
      </>)),
      "No tools listed yet.", q ? 1 : T.length,
      t && <>
        <DrawerHead icon={<CatIcon cat={t.category} lg />} title={t.name} sub={`${CATEGORY_LABELS[t.category]} · ${t.condition}`}
          side={<Status kind={avail(t)[1]}>{avail(t)[0]}</Status>} onClose={close} />
        <div className="drawer__main">
          <dl className="facts">
            <div><dt>Lender</dt><dd><Avatar name={t.ownerName} />{t.ownerName}</dd></div>
            <div><dt>Trust</dt><dd>{trustChip(t.ownerTrusted)}</dd></div>
            <div><dt>Shelf</dt><dd><CatIcon cat={t.category} />{CATEGORY_LABELS[t.category]}</dd></div>
            <div><dt>Condition</dt><dd>{t.condition}</dd></div>
          </dl>
          {t.description && <p className="desc">{t.description}</p>}
          {error && <p className="error">{error}</p>}
          <section className="admin-act danger-zone">
            <div><h3>Remove this listing</h3><p className="muted">It leaves every shelf, and any open request or loan for it is cancelled and the borrower told. {t.mine ? <>It&apos;s yours: <Link className="link" href="/my-listings">edit it in My listings</Link>.</> : <>Only {t.ownerName} can edit it.</>}</p></div>
            <button className="primary danger" onClick={() => setAsk({ title: `Remove ${t.name}?`, body: `It leaves every shelf and ${t.ownerName}'s open requests and loans for it are cancelled.`,
              action: "Remove listing", run: () => run(async () => { await remove({ toolId: t._id }); close(); }) })}><Icon name="trash" />Remove listing</button>
          </section>
          {trustCard(t.ownerId, t.ownerName, t.ownerTrusted)}
        </div>
      </>, t ? t.name : "Listing", "Tool, lender or shelf…");
  }

  const P = problems.data!.page;
  const p = P.find((x) => x.id === picked);
  return page(PROBLEM_COLS, "Automation", <>Messages n8n couldn&apos;t deliver, newest first. {problems.data!.total !== null && <span className="count">{problems.data!.total} {q ? "match" : "in all"}</span>}</>,
    ["", "Problem", "Detail", "When", "Status", ""],
    P.map((x) => row(x.id, <>
      <span className="cat" data-page="trash" aria-hidden="true"><Icon name="alert" /></span>
      <span className="cell"><b>{KIND[x.kind] ?? x.kind}</b></span>
      <span className="muted opt">{x.detail}</span>
      <span className="muted opt"><When at={x.at} /></span>
      <Status kind="bad">Failed</Status>
    </>)),
    "Nothing has failed. Every message reached n8n.", q ? 1 : P.length,
    p && <>
      <DrawerHead icon={<span className="cat lg" data-page="trash"><Icon name="alert" /></span>} title={KIND[p.kind] ?? p.kind} sub={`${stamp(p.at)} · ${age(p.at)} ago`}
        side={<Status kind="bad">Failed</Status>} onClose={close} />
      <div className="drawer__main">
        <section><h3>What happened</h3><p className="desc">{p.detail}</p></section>
        <p className="muted">{p.kind === "delivery_failed"
          ? "LendLoop tried five times over about a minute, then gave up. Check that n8n is running and the tunnel URL is current."
          : "An n8n workflow stopped with an error. Open its execution in n8n to see which node failed."}</p>
      </div>
    </>, p ? KIND[p.kind] ?? p.kind : "Problem", "Workflow or error…");
}
