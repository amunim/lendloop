"use client";

// The find bar: tool, shelf, condition and dates in one strip. Browse and the landing page both use it.
import { useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { CatIcon, PageIcon, Calendar, Icon, Select, useDismiss } from "@/components/ui";
import { dayRange } from "@/lib/dates";
import { CATEGORIES, CATEGORY_LABELS, CONDITIONS } from "@/lib/format";
import { todayUtc } from "@/convex/lib/dates";

type Range = { start: string; end: string };
export const SHELVES = [{ value: "", label: "Every shelf", icon: <PageIcon name="search" /> },
  ...CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABELS[c], icon: <CatIcon cat={c} /> }))];
const CONDS = [{ value: "", label: "Any" }, ...CONDITIONS.map((c) => ({ value: c, label: c[0].toUpperCase() + c.slice(1) }))];

export function FindBar({ q, setQ, shelf, setShelf, condition, setCondition, dates, input, children }: {
  q: string; setQ: (v: string) => void;
  shelf: string; setShelf: (v: string) => void;
  condition: string; setCondition: (v: string) => void;
  dates: { range: Range | null; picking: boolean; pick: (d: string) => void; clear: () => void };
  /** extra props for the tool input (the landing page's suggestions) */
  input?: InputHTMLAttributes<HTMLInputElement>;
  /** shown under the tool input */
  children?: ReactNode;
}) {
  return (
    <div className="find" role="search">
      <label className="find__seg find__q"><small>Tool</small>
        <span className="find__in"><Icon name="search" /><input type="search" placeholder="Drill, ladder, mixer…" value={q} onChange={(e) => setQ(e.target.value)} {...input} /></span>
        {children}</label>
      <label className="find__seg"><small>Shelf</small>
        <Select label="Shelf" value={shelf} options={SHELVES} onChange={setShelf} /></label>
      <label className="find__seg"><small>Condition</small>
        <Select label="Condition" value={condition} options={CONDS} onChange={setCondition} /></label>
      <Dates {...dates} />
    </div>
  );
}

// The dates segment: a calendar that drops down under it, closed by Escape or a click outside.
function Dates({ range, picking, pick, clear }: { range: Range | null; picking: boolean; pick: (d: string) => void; clear: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, () => setOpen(false), ref);
  const choose = (d: string) => { pick(d); if (picking) setOpen(false); };
  return (
    <div className="find__seg find__dates" ref={ref}>
      <small>Dates</small>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="clock" />{range ? (picking ? `From ${dayRange(range.start, range.start)}…` : dayRange(range.start, range.end)) : "Any dates"}
      </button>
      {open && (
        <div className="find__pop">
          <p className="muted">{picking ? "Now pick the day you’d bring it back." : "Pick the day you’d collect it, then the day it comes back."}</p>
          <Calendar start={range?.start ?? ""} end={range?.end ?? ""} events={[]} onPick={choose} min={todayUtc()} pending={picking}
            months={window.matchMedia("(max-width: 720px)").matches ? 1 : 2} />
          {range && <button type="button" className="link" onClick={() => { clear(); setOpen(false); }}>Any dates</button>}
        </div>
      )}
    </div>
  );
}
