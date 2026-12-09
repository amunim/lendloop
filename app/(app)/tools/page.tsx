"use client";

import { Suspense, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import Loading from "@/app/(app)/loading";
import { CatIcon, Drawer, Icon, PageIcon, useRange, useServerPage } from "@/components/ui";
import { FindBar } from "@/components/FindBar";
import { todayUtc } from "@/convex/lib/dates";
import { dayRange } from "@/lib/dates";
import { CATEGORIES, CATEGORY_LABELS, CONDITIONS, plural } from "@/lib/format";
import { BrowseRow } from "./_components/BrowseRow";
import { ToolDetail } from "./_components/ToolDetail";

type Category = Doc<"tools">["category"];
type Condition = (typeof CONDITIONS)[number];
type SortKey = "name" | "shelf" | "lender"; // the orders Convex has an index for
const COLS = "32px minmax(0, 1.8fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, .7fr) 150px 16px";

export default function BrowsePage() {
  return <Suspense><Browse /></Suspense>;
}

/** Filters arriving in the link: the shelf from the sidebar, the rest from the landing page's find bar. */
function useLinkFilters() {
  const params = useSearchParams();
  const shelf = params.get("category") ?? "";
  const [from, to] = [params.get("from") ?? "", params.get("to") ?? ""];
  return {
    category: CATEGORIES.includes(shelf) ? (shelf as Category) : undefined,
    q: params.get("q") ?? "",
    condition: CONDITIONS.find((c) => c === params.get("condition")) ?? "",
    dates: from && to && from >= todayUtc() && from <= to ? { start: from, end: to } : null,
  };
}

// Every shelf: search, filter by shelf, condition and free dates, sort, and ask to borrow from the drawer.
function Browse() {
  const router = useRouter();
  const path = usePathname();
  const link = useLinkFilters();
  const category = link.category;
  const [q, setQ] = useState(link.q);
  const [condition, setCondition] = useState<string>(link.condition);
  const dates = useRange(link.dates);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "name", dir: 1 });
  const [picked, setPicked] = useState<Id<"tools"> | null>(null);
  const [sent, setSent] = useState<Id<"tools">[]>([]); // asked for this visit: the drawer says so instead of the form
  const free = dates.range && !dates.picking ? dates.range : null;
  // Convex searches, filters, sorts and sends back one page; Previous/Next follow its cursor.
  const { data, pager } = useServerPage(api.tools.browse, {
    q: q.trim() || undefined, category, condition: (condition || undefined) as Condition | undefined,
    from: free?.start, to: free?.end, sort: sort.key, desc: sort.dir === -1,
  }, 8);
  if (data === undefined) return <Loading />;

  const { page: rows, total, everything } = data;
  const open = rows.find((t) => t._id === picked);
  const setShelf = (c: string) => router.replace(c ? `${path}?category=${c}` : path);
  const filtered = !!(q || condition || category || dates.range);
  const clearAll = () => { setQ(""); setCondition(""); dates.clear(); setShelf(""); };
  const sortBy = (key: SortKey) => setSort((s) => ({ key, dir: s.key === key ? (-s.dir as 1 | -1) : 1 }));
  const sortHead = (k: SortKey, label: string) => (
    <button type="button" className="sort" aria-sort={sort.key === k ? (sort.dir === 1 ? "ascending" : "descending") : "none"} onClick={() => sortBy(k)}>
      {label}<Icon name="chevron" />
    </button>
  );

  return (
    <div className="table" style={{ "--cols": COLS } as React.CSSProperties}>
      <div className="head">
        {category ? <CatIcon cat={category} /> : <PageIcon name="search" />}
        <div>
          <h1>{category ? CATEGORY_LABELS[category] : "Every shelf"}</h1>
          <p>Tools your neighbours lend. <span className="count">{total ?? "Searching"} of {plural(everything, "tool")}{free ? ` free ${dayRange(free.start, free.end)}` : ""}</span></p>
        </div>
      </div>

      <div className="filters">
        <FindBar q={q} setQ={setQ} shelf={category ?? ""} setShelf={setShelf} condition={condition} setCondition={setCondition} dates={dates} />
        {filtered && <button type="button" className="link" onClick={clearAll}>Clear all</button>}
      </div>

      {rows.length === 0 && data.isDone ? (
        <p className="empty">{everything === 0 ? "No tools listed yet." : "Nothing matches. Try other dates or clear a filter."}</p>
      ) : <>
        <div className="cols"><span />{sortHead("name", "Tool")}{sortHead("shelf", "Shelf")}{sortHead("lender", "Lender")}<span>Condition</span><span>Status</span><span /></div>
        <ul className="rows">{rows.map((t) => <BrowseRow key={t._id} t={t} onOpen={() => setPicked(t._id)} />)}</ul>
        {pager}
      </>}

      <Drawer open={!!open} onClose={() => setPicked(null)} label={open?.name ?? "Tool"}>
        {open && <ToolDetail key={open._id} tool={open} dates={free} sent={sent.includes(open._id)}
          onSent={() => setSent((ids) => [...ids, open._id])} onClose={() => setPicked(null)} />}
      </Drawer>
    </div>
  );
}
