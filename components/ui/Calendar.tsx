"use client";

import { useState } from "react";
import { todayUtc } from "@/convex/lib/dates";
import { MONTHS, dayRange, parseDay, shortDate } from "@/lib/dates";
import { overlapsAny, type Range } from "@/lib/loans";
import { Icon } from "./Icon";
import { Status } from "./Status";

/** Picking a date range by clicking: first click sets the start, the next sets the end. A pick over taken days starts again. */
export function useRange(initial: Range | null, taken: Range[] = []) {
  const [range, setRange] = useState<Range | null>(initial);
  const [picking, setPicking] = useState(false);
  const [crossed, setCrossed] = useState(false); // the last pick ran over taken days, so it started over
  function pick(d: string) {
    const over = picking && !!range && d > range.start && overlapsAny(range.start, d, taken);
    setCrossed(over);
    if (picking && range && d >= range.start && !over) { setRange({ start: range.start, end: d }); setPicking(false); }
    else { setRange({ start: d, end: d }); setPicking(true); }
  }
  return { range, picking, crossed, pick, clear: () => { setRange(null); setPicking(false); setCrossed(false); } };
}

export function Calendar({ start, end: picked, events, onPick, min, taken = [], pending, months = 1 }: {
  start: string; end: string; events: { date: string; title: string; sub: string }[]; onPick?: (iso: string) => void; min?: string; taken?: Range[];
  /** the start is picked and the end isn't yet: hovering a later day previews the range */
  pending?: boolean;
  /** months side by side (a picker); arrows on the outer ones move them together */
  months?: number;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const end = pending && hover && hover > start && !overlapsAny(start, hover, taken) ? hover : picked;
  const [view, setView] = useState((start || todayUtc()).slice(0, 7)); // start is "" while nothing is picked
  const s = parseDay((onPick ? view : start.slice(0, 7)) + "-01");
  const y0 = s.getUTCFullYear(), m0 = s.getUTCMonth();
  const today = todayUtc();
  const step = (n: number) => setView(new Date(Date.UTC(y0, m0 + n, 1)).toISOString().slice(0, 7));
  const month = (k: number) => {
  const first = new Date(Date.UTC(y0, m0 + k, 1));
  const y = first.getUTCFullYear(), m = first.getUTCMonth();
  const lead = (first.getUTCDay() + 6) % 7; // weeks start on Monday
  const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const cells = Array.from({ length: Math.ceil((lead + days) / 7) * 7 }, (_, i) => {
    const d = new Date(Date.UTC(y, m, i - lead + 1));
    const iso = d.toISOString().slice(0, 10);
    const cls = ["cal__d", d.getUTCMonth() !== m && "out", iso === start && "start", iso === end && "end",
      iso > start && iso < end && "in", iso === today && "now", overlapsAny(iso, iso, taken) && "taken"].filter(Boolean).join(" ");
    return onPick
      ? <button type="button" key={iso} className={cls} disabled={(!!min && iso < min) || overlapsAny(iso, iso, taken)} aria-pressed={iso >= start && iso <= end}
          aria-label={shortDate(iso)} onClick={() => onPick(iso)} onMouseEnter={() => setHover(iso)}><b>{d.getUTCDate()}</b></button>
      : <span key={iso} className={cls}><b>{d.getUTCDate()}</b></span>;
  });
  return (
    <div className="cal__mo" key={k}>
      <div className="cal__head">
        {months > 1 && k === 0 && <button type="button" className="icon-btn cal__prev" aria-label="Previous month" disabled={!!min && view <= min.slice(0, 7)} onClick={() => step(-1)}><Icon name="chevron" /></button>}
        <div className="cal__month">{first.toLocaleString("en", { month: "long", timeZone: "UTC" })} <span>{y}</span></div>
        {onPick && months === 1 && <>
          <button type="button" className="icon-btn cal__prev" aria-label="Previous month" disabled={!!min && view <= min.slice(0, 7)} onClick={() => step(-1)}><Icon name="chevron" /></button>
          <button type="button" className="icon-btn" aria-label="Next month" onClick={() => step(1)}><Icon name="chevron" /></button>
        </>}
        <span className="spacer" />
        {months > 1 && k === months - 1 && <button type="button" className="icon-btn" aria-label="Next month" onClick={() => step(1)}><Icon name="chevron" /></button>}
        {months === 1 && start && <Status kind="plain">{dayRange(start, end)}</Status>}
      </div>
      <div className="cal__dow" aria-hidden="true">{["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => <span key={d}>{d}</span>)}</div>
      <div className={`cal__days${end !== picked ? " preview" : ""}`} aria-hidden={!onPick} onMouseLeave={() => setHover(null)}>{cells}</div>
    </div>
  );
  };
  return (
    <div className={`cal${months > 1 ? " cal--multi" : ""}`} role={onPick ? "group" : "img"} aria-label={`${MONTHS[m0]} ${y0} calendar, ${start} to ${end} selected`}>
      {months > 1 ? <div className="cal__months">{Array.from({ length: months }, (_, k) => month(k))}</div> : month(0)}
      {taken.length > 0 && <p className="cal__key"><i />Already lent out</p>}
      {events.length > 0 && (
        <div className="cal__events">
          {events.map((e) => { const d = parseDay(e.date); return (
            <div className="cal__ev" key={e.date + e.title}>
              <span className="cal__date"><b>{d.getUTCDate()}</b><i>{MONTHS[d.getUTCMonth()]}</i></span>
              <span><span className="t">{e.title}</span><br /><span className="s">{e.sub}</span></span>
            </div>
          ); })}
        </div>
      )}
    </div>
  );
}
