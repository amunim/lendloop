"use client";

// Charts for lenders: how much a tool is out, week by week; which tools get used; who has what, when.
// Colours (validated with the dataviz checker on white): out #2f8a63, booked #d49a12 (hatched, low contrast so
// always labelled), late #c8433a. Every mark has a tooltip and every chart a legend.
import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { todayUtc } from "@/convex/lib/dates";
import { Avatar, Icon, useDismiss } from "@/components/ui";
import { age, dayRange, stamp, shortDate } from "@/lib/dates";
import { type LoanView } from "@/lib/loans";

type Kind = "out" | "late" | "booked" | "asked" | "back";
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => iso(Date.parse(d + "T00:00:00Z") + n * 864e5);
const monday = (d: string) => addDays(d, -((new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7));
const dm = (d: string) => `${Number(d.slice(8))} ${MON[Number(d.slice(5, 7)) - 1]}`;

/** What a loan was doing on day d: out on time, out late, booked ahead. Undefined when it didn't hold the tool. */
export function dayKind(l: LoanView, d: string, today = todayUtc()): Kind | undefined {
  if (l.status === "approved") {
    if (d >= l.startDate && d <= l.endDate) return d <= today ? "out" : "booked";
    if (l.endDate < today && d > l.endDate && d <= today) return "late";
  }
  if (l.status === "returned") {
    const back = l.returnedAt ? iso(l.returnedAt) : l.endDate;
    if (d >= l.startDate && d <= l.endDate && d <= back) return "out";
    if (d > l.endDate && d <= back) return "late";
  }
}
const heldTo = (l: LoanView, today = todayUtc()) =>
  l.status === "approved" && l.endDate < today ? today
  : l.status === "returned" && l.returnedAt && iso(l.returnedAt) > l.endDate ? iso(l.returnedAt) : l.endDate;
const lateDays = (l: LoanView, today = todayUtc()) =>
  l.status === "approved" || l.status === "returned" ? Math.max(0, Math.round((Date.parse(heldTo(l, today)) - Date.parse(l.endDate)) / 864e5)) : 0;

// One tooltip for every chart: follows the pointer, or sits under a focused mark.
function useTip() {
  const [tip, setTip] = useState<{ x: number; y: number; body: ReactNode } | null>(null);
  const on = (body: ReactNode) => ({
    tabIndex: 0,
    onMouseMove: (e: React.MouseEvent) => setTip({ x: e.clientX, y: e.clientY, body }),
    onFocus: (e: React.FocusEvent) => { const r = e.currentTarget.getBoundingClientRect(); setTip({ x: r.left + r.width / 2, y: r.bottom, body }); },
    onMouseLeave: () => setTip(null), onBlur: () => setTip(null),
  });
  const el = tip && <div className="tip" role="tooltip" style={{ left: tip.x, top: tip.y }}>{tip.body}</div>;
  return { on, el, hide: () => setTip(null) };
}

export const Key = ({ items }: { items: [Kind, string][] }) => (
  <ul className="chart__key">{items.map(([k, label]) => <li key={k}><i className={`sw ${k}`} />{label}</li>)}</ul>
);

/**
 * One tool, 12 weeks (8 back, this one, 3 ahead): days it was out each week, late days in red, booked days hatched.
 * Answers the lender's question "is this tool in demand, and is it coming back?".
 */
export function ToolWeeks({ loans }: { loans: LoanView[] }) {
  const today = todayUtc();
  const { on, el } = useTip();
  const first = addDays(monday(today), -8 * 7);
  const weeks = Array.from({ length: 12 }, (_, w) => {
    const start = addDays(first, w * 7);
    const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    const count = { out: 0, late: 0, booked: 0 } as Record<"out" | "late" | "booked", number>;
    const who = new Set<string>();
    for (const d of days) for (const l of loans) {
      const k = dayKind(l, d, today);
      if (k === "out" || k === "late" || k === "booked") { count[k]++; who.add(l.borrowerName); }
    }
    return { start, count, who: [...who], now: start === monday(today) };
  });
  const past = weeks.slice(0, 9).reduce((n, w) => n + w.count.out + w.count.late, 0);
  return (
    <figure className="chart">
      <figcaption className="chart__head">
        <b>{past} day{past === 1 ? "" : "s"} out</b><span>in the last 9 weeks</span>
        <span className="spacer" /><Key items={[["out", "Out"], ["late", "Late"], ["booked", "Booked"]]} />
      </figcaption>
      <div className="weeks" role="list" aria-label="Days out per week">
        {weeks.map((w, i) => {
          const newMonth = i === 0 || w.start.slice(5, 7) !== weeks[i - 1].start.slice(5, 7);
          const total = w.count.out + w.count.late + w.count.booked;
          const label = `Week of ${dm(w.start)}: ${total ? [w.count.out && `${w.count.out} out`, w.count.late && `${w.count.late} late`, w.count.booked && `${w.count.booked} booked`].filter(Boolean).join(", ") : "on the shelf"}`;
          return (
            <div key={w.start} role="listitem" aria-label={label} className={`weeks__col${w.now ? " now" : ""}`}
              {...on(<><b>Week of {dm(w.start)}</b>{total ? <>
                {(["out", "late", "booked"] as const).filter((k) => w.count[k]).map((k) => <span key={k}><i className={`sw ${k}`} />{w.count[k]} day{w.count[k] === 1 ? "" : "s"} {k === "out" ? "out" : k}</span>)}
                <small>{w.who.join(", ")}</small></> : <span>On the shelf all week</span>}</>)}>
              <div className="weeks__bar">
                {(["booked", "late", "out"] as const).map((k) => w.count[k] > 0 && <i key={k} className={k} style={{ height: `${(w.count[k] / 7) * 100}%` }} />)}
              </div>
              <span className="weeks__x">{w.now ? "Now" : newMonth ? MON[Number(w.start.slice(5, 7)) - 1] : ""}</span>
            </div>
          );
        })}
      </div>
      {el}
    </figure>
  );
}

/** Every tool you lend, last 30 days: days out, the late part in red. Shows which tools neighbours actually want. */
export function ToolUse({ tools, loans }: { tools: { _id: string; name: string }[]; loans: LoanView[] }) {
  const today = todayUtc();
  const { on, el } = useTip();
  const days = Array.from({ length: 30 }, (_, i) => addDays(today, i - 29));
  const rows = tools.map((t) => {
    const mine = loans.filter((l) => l.toolId === t._id);
    let out = 0, late = 0;
    for (const d of days) {
      const k = mine.map((l) => dayKind(l, d, today)).find(Boolean);
      if (k === "out") out++; else if (k === "late") late++;
    }
    const asks = mine.filter((l) => l.requestedAt >= Date.parse(days[0])).length;
    return { ...t, out, late, asks };
  }).sort((a, b) => b.out + b.late - (a.out + a.late) || b.asks - a.asks);
  return (
    <figure className="chart">
      <figcaption className="chart__head"><span>Days out, last 30 days</span><span className="spacer" /><Key items={[["out", "Out"], ["late", "Late"]]} /></figcaption>
      <ul className="use">
        {rows.map((r) => (
          <li key={r._id} aria-label={`${r.name}: ${r.out + r.late} days out${r.late ? `, ${r.late} late` : ""}, ${r.asks} requests`}
            {...on(<><b>{r.name}</b><span><i className="sw out" />{r.out} day{r.out === 1 ? "" : "s"} out on time</span>
              {r.late > 0 && <span><i className="sw late" />{r.late} day{r.late === 1 ? "" : "s"} late</span>}
              <small>{r.asks} request{r.asks === 1 ? "" : "s"} in 30 days</small></>)}>
            <span className="use__name">{r.name}</span>
            <span className="use__track">
              {r.out > 0 && <i className="out" style={{ width: `${(r.out / 30) * 100}%` }} />}
              {r.late > 0 && <i className="late" style={{ width: `${(r.late / 30) * 100}%` }} />}
            </span>
            <span className="use__n">{r.out + r.late}<small>/30</small></span>
          </li>
        ))}
      </ul>
      {el}
    </figure>
  );
}

/** A bar on a calendar: one loan, or requests with overlapping dates grouped into one "N asks" bar. */
type Slot = { key: string; loans: LoanView[]; from: string; to: string; kind: Kind };

function slotsOf(loans: LoanView[], today: string, group = true): Slot[] {
  const out: Slot[] = [];
  const asks = loans.filter((l) => l.status === "requested").sort((a, b) => a.startDate.localeCompare(b.startDate));
  for (const l of asks) {
    const last = out[out.length - 1];
    if (group && last && l.startDate <= last.to) { last.loans.push(l); if (l.endDate > last.to) last.to = l.endDate; }
    else out.push({ key: l._id, loans: [l], from: l.startDate, to: l.endDate, kind: "asked" });
  }
  for (const l of loans.filter((x) => x.status === "approved" || x.status === "returned")) {
    const lt = lateDays(l, today);
    out.push({ key: l._id, loans: [l], from: l.startDate, to: heldTo(l, today),
      kind: l.status === "returned" ? "back" : lt ? "late" : l.startDate > today ? "booked" : "out" });
  }
  return out;
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
/** title: who (or what) the bar is about, for one loan */
function slotTip(s: Slot, today: string, title: (l: LoanView) => string) {
  if (s.kind === "asked") return <>
    <b>{s.loans.length === 1 ? `${title(s.loans[0])} · asked` : `${s.loans.length} neighbours asked for these days`}</b>
    {s.loans.map((l) => <span key={l._id}><i className="sw asked" />{l.borrowerName} · {dayRange(l.startDate, l.endDate)}</span>)}
    <small>{s.loans.length > 1 ? "Only one can have it. Click to choose who to answer." : "Click to answer"}</small>
  </>;
  const l = s.loans[0], lt = lateDays(l, today);
  const state = { back: lt ? `Returned ${plural(lt, "day")} late` : "Returned on time", late: `${plural(lt, "day")} late, not back yet`, booked: "Booked", out: "Out now", asked: "" }[s.kind];
  return <>
    <b>{title(l)}</b><span><i className={`sw ${s.kind}`} />{state}</span>
    <small>{shortDate(l.startDate)} to {shortDate(l.endDate)}{l.returnedAt ? ` · back ${shortDate(iso(l.returnedAt))}` : ""}{s.kind === "booked" ? ` · hand it over ${shortDate(l.startDate)}` : ""}</small>
  </>;
}

/** Clicking a bar opens that loan in Incoming; a group of asks first lists who asked. */
function useOpen(hideTip: () => void) {
  const router = useRouter();
  const [menu, setMenu] = useState<{ x: number; y: number; loans: LoanView[] } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(!!menu, () => setMenu(null), ref);
  const open = (s: Slot) => (e: React.SyntheticEvent<HTMLElement>) => {
    hideTip();
    if (s.loans.length === 1) return router.push(`/incoming?loan=${s.loans[0]._id}`);
    const r = e.currentTarget.getBoundingClientRect();
    setMenu({ x: Math.max(8, Math.min(r.left, window.innerWidth - 316)), y: r.bottom + 6, loans: s.loans });
  };
  const bar = (s: Slot) => ({
    role: "button", onClick: open(s),
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(s)(e); } },
  });
  const el = menu && (
    <div ref={ref} className="menu asks" role="menu" style={{ left: menu.x, top: menu.y }}>
      <p>{menu.loans.length} asked for overlapping days</p>
      {menu.loans.map((l) => (
        <Link key={l._id} role="menuitem" href={`/incoming?loan=${l._id}`} onClick={() => setMenu(null)}>
          <Avatar name={l.borrowerName} /><span><b>{l.borrowerName}</b><small>{dayRange(l.startDate, l.endDate)} · asked {stamp(l.requestedAt)}</small></span><Icon name="chevron" />
        </Link>
      ))}
    </div>
  );
  return { bar, el };
}

/** The bar's face: the borrower, or stacked avatars and "N asks" for a group. */
function SlotLabel({ s, late, bare, person }: { s: Slot; late?: boolean; bare?: boolean; person?: boolean }) {
  if (person) return <span>{late ? `${s.loans[0].toolName} · late` : s.loans[0].toolName}</span>;
  if (bare) return <span>{s.loans.length > 1 ? `${s.loans.length} asks` : late ? `${s.loans[0].borrowerName} · late` : s.loans[0].borrowerName}</span>; // a piece carried into the next week: no room for faces
  if (s.loans.length > 1) return <><span className="stack">{s.loans.slice(0, 3).map((l) => <Avatar key={l._id} name={l.borrowerName} />)}</span><span>{s.loans.length} asks</span></>;
  const name = s.loans[0].borrowerName;
  return <><Avatar name={name} /><span>{late ? `${name} · late` : name}</span></>;
}

/**
 * Your tools by day, three weeks at a time: who has what and when. Tools with nothing in these weeks are left out;
 * the rest sort by what matters today: overdue, out now, asks waiting, next booking, then the past.
 */
// The most relevant tools first; the rest are one click away in Listings.
const MAX_ROWS = 10;

export function BookingCalendar({ tools, loans }: { tools: { _id: string; name: string }[]; loans: LoanView[] }) {
  const today = todayUtc();
  const { on, el, hide } = useTip();
  const { bar, el: menu } = useOpen(hide);
  const home = addDays(monday(today), -7);
  const [from, setFrom] = useState(home);
  const days = Array.from({ length: 21 }, (_, i) => addDays(from, i));
  const to = days[20];
  const gap = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  // lower sorts first: [group, then within the group]
  const rank = (s: Slot): [number, number] =>
    s.kind === "late" ? [0, -lateDays(s.loans[0], today)]
    : s.kind === "back" ? [4, gap(s.to, today)] // already home, however recent
    : s.from <= today && s.to >= today ? [1, 0]
    : s.from > today ? [s.kind === "asked" ? 2 : 3, gap(today, s.from)]
    : [4, gap(s.to, today)];
  const rows = tools.map((t) => {
    const slots = slotsOf(loans.filter((l) => l.toolId === t._id), today).filter((s) => s.from <= to && s.to >= from)
      .sort((a, b) => a.from.localeCompare(b.from));
    // lanes: a bar goes on the first lane where it doesn't overlap the one before
    const ends: string[] = [];
    const placed = slots.map((s) => { let lane = ends.findIndex((e) => e < s.from); if (lane < 0) lane = ends.length; ends[lane] = s.to; return { s, lane }; });
    const best = slots.map(rank).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0];
    return { ...t, placed, lanes: Math.max(1, ends.length), best, late: slots.some((s) => s.kind === "late") };
  }).filter((r) => r.placed.length)
    .sort((a, b) => a.best[0] - b.best[0] || a.best[1] - b.best[1]);
  const col = (d: string) => gap(from, d) + 2; // grid line, after the name column
  const late = rows.filter((r) => r.late);
  return (
    <figure className="chart book">
      <figcaption className="chart__head">
        <button type="button" className="icon-btn cal__prev" aria-label="Earlier" onClick={() => setFrom(addDays(from, -7))}><Icon name="chevron" /></button>
        <b>{dayRange(from, to)}</b>
        <button type="button" className="icon-btn" aria-label="Later" onClick={() => setFrom(addDays(from, 7))}><Icon name="chevron" /></button>
        {from !== home && <button type="button" className="link" onClick={() => setFrom(home)}>Today</button>}
        {late.length > 0 && <span className="book__alert"><Icon name="alert" />{late.length} overdue</span>}
        <span className="spacer" /><Key items={[["out", "Out"], ["late", "Overdue"], ["booked", "Booked"], ["asked", "Asked"], ["back", "Returned"]]} />
      </figcaption>
      {rows.length === 0 ? <p className="nothing">Nothing on your tools between {shortDate(from)} and {shortDate(to)}.</p> : (
        <div className="book__grid" style={{ "--days": days.length } as React.CSSProperties}>
          <span />
          {days.map((d) => (
            <span key={d} className={`book__day${d === today ? " now" : ""}${[0, 6].includes(new Date(d + "T00:00:00Z").getUTCDay()) ? " end" : ""}`}>
              <small>{["S", "M", "T", "W", "T", "F", "S"][new Date(d + "T00:00:00Z").getUTCDay()]}</small>{Number(d.slice(8))}
            </span>
          ))}
          {rows.slice(0, MAX_ROWS).map((r) => (
            <div key={r._id} className="book__row" style={{ gridTemplateRows: `repeat(${r.lanes}, 30px)` }}>
              <span className={`book__tool${r.late ? " late" : ""}`}>{r.late && <Icon name="alert" />}{r.name}</span>
              {days.map((d) => <i key={d} className={`book__cell${d === today ? " now" : ""}`} style={{ gridColumn: col(d) }} />)}
              {r.placed.map(({ s, lane }) => {
                const a = Math.max(col(s.from), 2), b = Math.min(col(s.to), days.length + 1);
                const l = s.loans[0], lt = s.kind === "asked" ? 0 : lateDays(l, today);
                return (
                  <span key={s.key} className={`book__bar ${s.kind}`} {...bar(s)} {...on(slotTip(s, today, (l) => `${l.toolName} → ${l.borrowerName}`))}
                    aria-label={s.loans.length > 1 ? `${s.loans.length} asks for ${r.name}, ${dayRange(s.from, s.to)}` : `${r.name} to ${l.borrowerName}, ${dayRange(l.startDate, l.endDate)}`}
                    style={{ gridColumn: `${a} / ${b + 1}`, gridRow: lane + 1,
                      // a late loan: green for the days it was due, red after
                      ...(lt ? { "--due": `${Math.max(0, Math.min(100, ((col(l.endDate) + 1 - a) / (b + 1 - a)) * 100))}%` } : {}) } as React.CSSProperties}>
                    <SlotLabel s={s} />
                  </span>
                );
              })}
            </div>
          ))}
        </div>
      )}
      {el}{menu}
    </figure>
  );
}

/**
 * One tool, a month at a time: every loan as a bar across its days, split by what actually happened:
 * out on time (green), late (red, up to today while it isn't back), booked ahead (hatched), asked and waiting (dashed).
 * Requests for overlapping days share one bar.
 */
export function ToolCalendar({ loans, person }: { loans: LoanView[]; person?: boolean }) {
  const today = todayUtc();
  const { on, el, hide } = useTip();
  const { bar, el: menu } = useOpen(hide);
  const [month, setMonth] = useState(today.slice(0, 7));
  const first = `${month}-01`;
  const start = monday(first);
  const nextMonth = iso(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 1));
  const weeks = Array.from({ length: Math.ceil((Date.parse(nextMonth) - Date.parse(start)) / (7 * 864e5)) }, (_, w) => addDays(start, w * 7));
  const step = (n: number) => setMonth(iso(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + n, 1)).slice(0, 7));
  const slots = slotsOf(loans, today, !person).sort((a, b) => a.from.localeCompare(b.from));
  const kindOn = (s: Slot, d: string): Kind | undefined => s.kind === "asked" ? (d >= s.from && d <= s.to ? "asked" : undefined) : dayKind(s.loans[0], d, today);
  return (
    <figure className="chart tcal">
      <figcaption className="chart__head">
        <button type="button" className="icon-btn cal__prev" aria-label="Previous month" onClick={() => step(-1)}><Icon name="chevron" /></button>
        <b>{new Date(first + "T00:00:00Z").toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}</b>
        <button type="button" className="icon-btn" aria-label="Next month" onClick={() => step(1)}><Icon name="chevron" /></button>
        {month !== today.slice(0, 7) && <button type="button" className="link" onClick={() => setMonth(today.slice(0, 7))}>Today</button>}
        <span className="spacer" /><Key items={[["out", "Out"], ["late", "Late"], ["booked", "Booked"], ["asked", "Asked"]]} />
      </figcaption>
      <div className="tcal__dow" aria-hidden="true">{["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => <span key={d}>{d}</span>)}</div>
      {weeks.map((w) => {
        const days = Array.from({ length: 7 }, (_, i) => addDays(w, i));
        // each slot's days this week, cut into runs of the same kind; one lane per slot
        const lanes = slots.map((s) => {
          const runs: { k: Kind; a: number; b: number }[] = [];
          days.forEach((d, i) => {
            const k = kindOn(s, d);
            const last = runs[runs.length - 1];
            if (k && last && last.k === k && last.b === i - 1) last.b = i;
            else if (k) runs.push({ k, a: i, b: i });
          });
          return { s, runs };
        }).filter((x) => x.runs.length);
        return (
          <div key={w} className="tcal__week" style={{ gridTemplateRows: `22px repeat(${Math.max(1, lanes.length)}, 24px)` }}>
            {days.map((d, i) => (
              <span key={d} className={`tcal__day${d.slice(0, 7) !== month ? " out" : ""}${d === today ? " now" : ""}`} style={{ gridColumn: i + 1 }}>
                <b>{Number(d.slice(8))}</b>
              </span>
            ))}
            {lanes.map(({ s, runs }, lane) => runs.map((r) => (
              <span key={s.key + r.a} className={`book__bar ${r.k} tcal__bar`} style={{ gridColumn: `${r.a + 1} / ${r.b + 2}`, gridRow: lane + 2 }}
                aria-label={s.loans.length > 1 ? `${s.loans.length} asks, ${dayRange(s.from, s.to)}` : `${person ? s.loans[0].toolName : s.loans[0].borrowerName}, ${r.k}, ${dayRange(days[r.a], days[r.b])}`}
                {...bar(s)} {...on(slotTip(s, today, (l) => (person ? l.toolName : l.borrowerName)))}>
                {(r.a === 0 || days[r.a] === s.from || r.k === "late") && <SlotLabel s={s} late={r.k === "late"} bare={days[r.a] !== s.from} person={person} />}
              </span>
            )))}
          </div>
        );
      })}
      {el}{menu}
    </figure>
  );
}
