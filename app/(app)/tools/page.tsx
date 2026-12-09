"use client";

import { Suspense, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { api } from "@/convex/_generated/api";
import Loading from "@/app/(app)/loading";
import type { Id } from "@/convex/_generated/dataModel";
import RequestForm from "@/components/RequestForm";
import { Avatar, useServerPage, CatIcon, PageIcon, Drawer, DrawerHead, Icon, Status, avail, dayRange, useRange } from "@/components/ui";
import { FindBar } from "@/components/FindBar";
import { todayUtc } from "@/convex/lib/dates";
import { CATEGORIES, CATEGORY_LABELS, CONDITIONS } from "@/lib/format";

type Cat = "power-tools" | "hand-tools" | "garden" | "kitchen" | "camping" | "cleaning" | "other";
type SortKey = "name" | "shelf" | "lender"; // the orders Convex has an index for
type Cond = (typeof CONDITIONS)[number];
const COLS = "32px minmax(0, 1.8fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, .7fr) 150px 16px";
const PAGE = 8;

export default function BrowsePage() {
  return <Suspense><Browse /></Suspense>;
}

function Browse() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const raw = params.get("category");
  const category = CATEGORIES.includes(raw ?? "") ? (raw as Cat) : undefined;
  // the landing page's find bar hands its filters over in the link (?q=&condition=&from=&to=)
  const [q, setQ] = useState(params.get("q") ?? "");
  const [condition, setCondition] = useState(CONDITIONS.find((c) => c === params.get("condition")) ?? "");
  const [from, to] = [params.get("from") ?? "", params.get("to") ?? ""];
  const dates = useRange(from && to && from >= todayUtc() && from <= to ? { start: from, end: to } : null);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "name", dir: 1 });
  const free = dates.range && !dates.picking ? dates.range : null;
  // Convex searches, filters, sorts and sends back one page; Previous/Next follow its cursor.
  const { data, pager } = useServerPage(api.tools.browse, {
    q: q.trim() || undefined, category, condition: (condition || undefined) as Cond | undefined,
    from: free?.start, to: free?.end, sort: sort.key, desc: sort.dir === -1,
  }, PAGE);
  const [picked, setPicked] = useState<Id<"tools"> | null>(null);
  const [sent, setSent] = useState<Id<"tools"> | null>(null);
  if (data === undefined) return <Loading />;

  const setShelf = (c: string) => router.replace(c ? `${path}?category=${c}` : path);
  const { page: rows, total, everything } = data;
  const open = rows.find((t) => t._id === picked);
  const active = !!(q || condition || category || dates.range);
  const clearAll = () => { setQ(""); setCondition(""); dates.clear(); setShelf(""); };
  const head = (key: SortKey, label: string) => (
    <button type="button" className="sort" aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : "none"}
      onClick={() => setSort((s) => ({ key, dir: s.key === key ? (-s.dir as 1 | -1) : 1 }))}>{label}<Icon name="chevron" /></button>
  );

  return (
    <div className="table" style={{ "--cols": COLS } as React.CSSProperties}>
      <div className="head">
        {category ? <CatIcon cat={category} /> : <PageIcon name="search" />}
        <div><h1>{category ? CATEGORY_LABELS[category] : "Every shelf"}</h1><p>Tools your neighbours lend. <span className="count">{total ?? "Searching"} of {everything} tool{everything === 1 ? "" : "s"}{free ? ` free ${dayRange(free.start, free.end)}` : ""}</span></p></div>
      </div>

      <div className="filters">
        <FindBar q={q} setQ={setQ} shelf={category ?? ""} setShelf={setShelf} condition={condition} setCondition={setCondition} dates={dates} />
        {active && <button type="button" className="link" onClick={clearAll}>Clear all</button>}
      </div>

      {rows.length === 0 && data.isDone ? <p className="empty">{everything === 0 ? "No tools listed yet." : "Nothing matches. Try other dates or clear a filter."}</p> : <>
        <div className="cols"><span />{head("name", "Tool")}{head("shelf", "Shelf")}{head("lender", "Lender")}<span>Condition</span><span>Status</span><span /></div>
        <ul className="rows">
          {rows.map((t) => {
            const [label, kind] = avail(t);
            return (
              <li key={t._id}>
                <button type="button" className="row" onClick={() => setPicked(t._id)} aria-haspopup="dialog">
                  <CatIcon cat={t.category} />
                  <span className="cell"><b>{t.name}</b><small>{t.description}</small></span>
                  <span className="muted opt">{CATEGORY_LABELS[t.category]}</span>
                  <span className="who opt"><Avatar name={t.ownerName} /><span className="cell"><b>{t.mine ? "You" : t.ownerName}</b>{t.ownerTrusted && <small className="trusted"><Icon name="shield" />Trusted Lender</small>}</span></span>
                  <span className="muted opt">{t.condition}</span>
                  <Status kind={kind}>{label}</Status>
                  <span className="go opt"><Icon name="chevron" /></span>
                </button>
              </li>
            );
          })}
        </ul>
        {pager}
      </>}

      <Drawer open={!!open} onClose={() => setPicked(null)} label={open?.name ?? "Tool"}>
        {open && <>
          <DrawerHead icon={<CatIcon cat={open.category} lg />} title={open.name} sub={`${CATEGORY_LABELS[open.category]} · ${open.condition}`}
            side={<Status kind={avail(open)[1]}>{avail(open)[0]}</Status>} onClose={() => setPicked(null)} />
          <div className="drawer__main">
            <dl className="facts">
              <div><dt>Lender</dt><dd><Avatar name={open.ownerName} />{open.mine ? "You" : open.ownerName}</dd></div>
              <div><dt>Trust</dt><dd>{open.ownerTrusted ? <Status kind="accent">Trusted Lender</Status> : "Neighbour"}</dd></div>
              <div><dt>Shelf</dt><dd><CatIcon cat={open.category} />{CATEGORY_LABELS[open.category]}</dd></div>
              <div><dt>Condition</dt><dd>{open.condition}</dd></div>
            </dl>
            {open.description && <p className="desc">{open.description}</p>}
            {open.mine ? <p className="muted">This is your listing. Manage it under My listings.</p>
              : sent === open._id ? <div className="check"><Icon name="check" />Request sent. Track it under My requests.</div>
              : <section><h3>Ask to borrow it</h3><RequestForm key={open._id} dates={free ?? undefined} toolId={open._id} toolName={open.name} lender={open.ownerName} onDone={() => setSent(open._id)} /></section>}
          </div>
        </>}
      </Drawer>
    </div>
  );
}

