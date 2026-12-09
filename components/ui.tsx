"use client";

// The landing page's window pieces (public/index.html), as app components.
import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { todayUtc } from "@/convex/lib/dates";
import { useQuery } from "convex/react";
import type { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server";

export type LoanView = {
  _id: string; toolId?: string; borrowerId?: string; returnedAt?: number; toolName: string; startDate: string; endDate: string; status: string; requestedAt: number;
  ownerName: string; borrowerName: string; toolDescription?: string;
  steps?: { status: string; at: number; note?: string }[];
  activity: { kind: string; status: string; detail?: string; at: number }[];
};

const PATHS: Record<string, ReactNode> = {
  inbox: <><path d="M2.5 9h3l1 1.5h3l1-1.5h3" /><path d="M2.5 9 4 3.5h8L13.5 9v3.5h-11z" /></>,
  list: <path d="M3 4.5h10M3 8h10M3 11.5h6" />,
  clock: <><circle cx="8" cy="8" r="5.5" /><path d="M8 5v3l2 1.5" /></>,
  search: <><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></>,
  check: <path d="m3.5 8.4 2.8 2.8 6.2-6.4" />,
  shield: <><path d="M8 1.8 13 4v3.6c0 3-2.1 5.4-5 6.6-2.9-1.2-5-3.6-5-6.6V4z" /><path d="m5.8 8 1.6 1.6 3-3.2" /></>,
  send: <path d="M14 2 7 9M14 2l-4.5 12-2.5-5-5-2.5z" />,
  alert: <><path d="M8 2.5 14 13H2z" /><path d="M8 6.5v3M8 11.2v.1" /></>,
  people: <><circle cx="6" cy="5.5" r="2.5" /><path d="M1.5 13.5c0-2.5 2-4.5 4.5-4.5s4.5 2 4.5 4.5" /><path d="M10.5 3.2a2.5 2.5 0 0 1 0 4.6M12 9.3c1.5.6 2.5 2.2 2.5 4.2" /></>,
  plus: <path d="M8 3v10M3 8h10" />,
  bell: <><path d="M4 11V7.5a4 4 0 0 1 8 0V11l1 1.5H3z" /><path d="M6.5 14.2h3" /></>,
  grid: <><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1.2" /><rect x="9" y="2.5" width="4.5" height="4.5" rx="1.2" /><rect x="2.5" y="9" width="4.5" height="4.5" rx="1.2" /><rect x="9" y="9" width="4.5" height="4.5" rx="1.2" /></>,
  arrow: <path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" />,
  out: <><path d="M9.5 3.5H12.5v3" /><path d="M12.5 3.5 7.5 8.5" /><path d="M11 9.5v3h-7.5v-7.5h3" /></>,
  x: <path d="M4 4l8 8M12 4l-8 8" />,
  chevron: <path d="m6 3.5 4.5 4.5L6 12.5" />,
  edit: <path d="M10.5 3 13 5.5 6 12.5H3.5V10z" />,
  trash: <><path d="M2.5 4.5h11M6.5 4.5V3h3v1.5" /><path d="M4 4.5 4.8 13.5h6.4L12 4.5" /></>,
  // one per shelf (lib/format CATEGORIES)
  "power-tools": <><path d="M2.5 4.5h7.5v3.5H2.5z" /><path d="M10 5.5h3.5M10 7h2" /><path d="M4.5 8v5.5h2.5l-.5-5.5" /></>,
  "hand-tools": <><path d="m9 2.5 4.5 4.5-1.6 1.6L7.4 4.1z" /><path d="m8.2 5.3-5.7 5.7 2.5 2.5 5.7-5.7" /></>,
  garden: <><path d="M8 14V8" /><path d="M8 8c0-3 2-5 5.5-5 0 3.5-2 5-5.5 5z" /><path d="M8 10.5C8 8.2 6.5 6.5 3 6.5c0 2.7 1.5 4 5 4z" /></>,
  kitchen: <><path d="M3 7h10v4.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M1.5 8.5H3M13 8.5h1.5M6 5V3.5M8 5V2.5M10 5V3.5" /></>,
  camping: <><path d="M1.5 13.5h13M3 13.5 8 3.5l5 10" /><path d="M8 9 6.5 13.5M8 9l1.5 4.5" /></>,
  cleaning: <><path d="M8 2v3.5M8 10.5V14M2 8h3.5M10.5 8H14" /><path d="m4 4 1.8 1.8M10.2 10.2 12 12M12 4l-1.8 1.8M5.8 10.2 4 12" /></>,
  other: <><path d="M2.5 5 8 2.5 13.5 5v6L8 13.5 2.5 11z" /><path d="M2.5 5 8 7.5 13.5 5M8 7.5v6" /></>,
};
/** The page's own icon, in its tinted tile: the same icon as its sidebar link. */
export const PageIcon = ({ name }: { name: keyof typeof PATHS }) => <span className="cat" data-page={name} aria-hidden="true"><Icon name={name} /></span>;

export const Icon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg className="ic" viewBox="0 0 16 16" aria-hidden="true">{PATHS[name]}</svg>
);

export const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#0e4f3a" /><rect x="8" y="9" width="16" height="4" rx="2" fill="#f8f7f1" /><rect x="8" y="15" width="16" height="4" rx="2" fill="#f8f7f1" opacity=".75" /><rect x="8" y="21" width="16" height="4" rx="2" fill="#f8f7f1" opacity=".5" /></svg>
);

// A shelf's icon on its own tint (the colours are in globals.css, [data-cat]).
export const CatIcon = ({ cat, lg }: { cat: string; lg?: boolean }) => (
  <span className={`cat${lg ? " lg" : ""}`} data-cat={cat} aria-hidden="true"><Icon name={cat in PATHS ? cat : "other"} /></span>
);

// A sheet from the right (or, with modal, a centred dialog), on the native <dialog>: focus stays inside, Escape and a backdrop click close it.
/** Closes a dropdown on a click outside it or on Escape. */
export function useDismiss(open: boolean, close: () => void, ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", out); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", out); document.removeEventListener("keydown", esc); };
  }, [open, close, ref]);
}

/** The app's dropdown: a button and a listbox in our own menu style, with arrow keys, Enter and Escape. */
export function Select<T extends string>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: string; icon?: ReactNode }[]; onChange: (v: T) => void; label: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<React.CSSProperties>({});
  const ref = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const close = () => setOpen(false);
  useDismiss(open, close, ref);
  const current = options.find((o) => o.value === value) ?? options[0];
  // Fixed to the viewport so a dialog's scroll area can't clip it; opens upward when there's no room below.
  const show = () => {
    const box = (ref.current?.closest(".find__seg") ?? ref.current)!.getBoundingClientRect();
    const room = window.innerHeight - box.bottom, tall = Math.min(300, options.length * 34 + 8);
    setPos({ left: box.left, minWidth: box.width, ...(room < tall + 12 && box.top > room ? { bottom: window.innerHeight - box.top + 6 } : { top: box.bottom + 6 }) });
    setActive(Math.max(0, options.indexOf(current)));
    setOpen(true);
  };
  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    const away = (e: Event) => { if (!list.current?.contains(e.target as Node)) setOpen(false); }; // the page scrolled under it
    window.addEventListener("scroll", away, true); window.addEventListener("resize", away);
    return () => { window.removeEventListener("scroll", away, true); window.removeEventListener("resize", away); };
  }, [open]);
  const choose = (i: number) => { onChange(options[i].value); close(); ref.current?.querySelector("button")?.focus(); };
  function keys(e: React.KeyboardEvent) {
    const move: Record<string, number> = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: options.length - 1 };
    if (e.key in move) { e.preventDefault(); setActive(Math.min(options.length - 1, Math.max(0, move[e.key]))); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(active); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); ref.current?.querySelector("button")?.focus(); } // not the dialog around it
    else if (e.key === "Tab") close();
  }
  return (
    <div className="select" ref={ref}>
      <button type="button" className="select__btn" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${current.label}`}
        onClick={() => (open ? close() : show())} onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); show(); } }}>
        {current.icon}<span>{current.label}</span><Icon name="chevron" />
      </button>
      {open && (
        <ul className="menu" role="listbox" ref={list} tabIndex={-1} style={pos} aria-label={label} aria-activedescendant={`${id}-${active}`} onKeyDown={keys}>
          {options.map((o, i) => (
            <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={o.value === value} className={i === active ? "on" : ""}
              onMouseEnter={() => setActive(i)} onClick={(e) => { e.preventDefault(); choose(i); }}>
              {o.icon}<span>{o.label}</span>{o.value === value && <Icon name="check" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export type Ask = { title: string; body: string; action: string; run: () => void };
export function Confirm({ ask, onClose }: { ask: Ask | null; onClose: () => void }) {
  return (
    <Drawer modal open={!!ask} onClose={onClose} label={ask?.title ?? "Confirm"}>
      {ask && <>
        <DrawerHead icon={<span className="cat lg" data-page="trash"><Icon name="trash" /></span>} title={ask.title} sub={ask.body} onClose={onClose} />
        <footer className="drawer__foot"><span className="spacer" /><button onClick={onClose}>Cancel</button>
          <button className="primary danger" onClick={() => { ask.run(); onClose(); }}>{ask.action}</button></footer>
      </>}
    </Drawer>
  );
}

export function Drawer({ open, onClose, label, modal, sheet, children }: { open: boolean; onClose: () => void; label: string; modal?: boolean; sheet?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (open && d && !d.open) d.showModal();
    if (!open && d?.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`drawer${modal ? " modal" : ""}${sheet ? " sheet" : ""}`} aria-label={label} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      {open && <div className="drawer__body">{children}</div>}
    </dialog>
  );
}
export const DrawerHead = ({ icon, title, sub, side, onClose }: { icon: ReactNode; title: string; sub: ReactNode; side?: ReactNode; onClose: () => void }) => (
  <header className="drawer__head">
    {icon}
    <div className="drawer__title"><h2>{title}</h2><p>{sub}</p></div>
    {side}
    <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
  </header>
);
/** A page with nothing in it yet: what will show here, how it gets here, and the one way to start. */
export function EmptyState({ icon, title, text, steps, children }: {
  icon: keyof typeof PATHS; title: string; text: string; steps?: [keyof typeof PATHS, string][]; children?: ReactNode;
}) {
  return (
    <div className="void">
      <span className="void__art" aria-hidden="true"><i /><i /><b><Icon name={icon} /></b></span>
      <h2>{title}</h2>
      <p>{text}</p>
      {steps && (
        <ol className="void__steps">
          {steps.map(([i, s]) => <li key={s}><span><Icon name={i} /></span>{s}</li>)}
        </ol>
      )}
      {children && <div className="void__acts">{children}</div>}
    </div>
  );
}
/** "9 Dec, 14:32" in the viewer's time zone: when something happened, on every timeline and log. */
export const stamp = (ms: number) => new Date(ms).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const When = ({ at }: { at: number }) => (
  <time dateTime={new Date(at).toISOString()} title={`${age(at)} ago`} suppressHydrationWarning>{stamp(at)}</time>
);
export const when = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
const tone = (name: string) => ([...name].reduce((h, c) => h + c.charCodeAt(0), 0) % 5) + 1;
export const Avatar = ({ name, lg }: { name: string; lg?: boolean }) => (
  <span className={`av${lg ? " lg" : ""}`} data-tone={tone(name)} aria-hidden="true">{initials(name)}</span>
);


// Overdue is not stored: an approved loan whose end date is before today (UTC), as on the server.
export function loanState(l: Pick<LoanView, "status" | "endDate">): [string, string] {
  if (l.status === "approved") {
    const today = todayUtc();
    if (l.endDate < today) return ["Overdue", "bad"];
    if (l.endDate === today) return ["Due today", "you"];
    return ["Approved", "accent"];
  }
  return ({
    requested: ["Requested", "hl"], returned: ["Returned", "done"],
    declined: ["Declined", "bad"], cancelled: ["Cancelled", "done"], expired: ["Expired", "done"],
  } as Record<string, [string, string]>)[l.status] ?? [l.status, ""];
}
export const Status = ({ children, kind = "" }: { children: ReactNode; kind?: string }) => (
  <span className={`st ${kind}`}>{children}</span>
);

export function age(ms: number) {
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000));
  if (m < 60) return `${m}m`;
  if (m < 60 * 24) return `${Math.round(m / 60)}h`;
  if (m < 60 * 24 * 14) return `${Math.round(m / 1440)}d`;
  return `${Math.round(m / 10080)}w`;
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const parse = (iso: string) => new Date(iso + "T00:00:00Z");
export const shortDate = (iso: string) => { const d = parse(iso); return `${DOW[d.getUTCDay()]} ${d.getUTCDate()} ${MON[d.getUTCMonth()]}`; };
export const dayRange = (a: string, b: string) => {
  const x = parse(a), y = parse(b);
  if (a === b) return `${x.getUTCDate()} ${MON[x.getUTCMonth()]}`;
  return x.getUTCMonth() === y.getUTCMonth() ? `${x.getUTCDate()}–${y.getUTCDate()} ${MON[y.getUTCMonth()]}` : `${x.getUTCDate()} ${MON[x.getUTCMonth()]}–${y.getUTCDate()} ${MON[y.getUTCMonth()]}`;
};

// The landing calendar: the month of the loan's start, the range in ink, today dotted, its dates as rows.
// With onPick its days are buttons (none before min) and arrows page through the months.
/** One wording for a listing's availability, on every page: what it is doing now, with its dates. */
export function avail(t: { availability: string; booked?: { start: string; end: string }[] }): [string, string] {
  const today = todayUtc();
  const out = t.booked?.find((r) => r.start <= today);
  const next = t.booked?.find((r) => r.start > today);
  if (t.availability === "on_loan") return out && out.end < today ? ["Overdue", "bad"] : [out ? `Out until ${dayRange(out.end, out.end)}` : "On loan", "you"];
  if (t.availability === "reserved") return [next ? `Booked ${dayRange(next.start, next.end)}` : "Booked", "hl"];
  return ["On the shelf", "accent"];
}

export type Range = { start: string; end: string };
export const overlapsAny = (a: string, b: string, ranges: Range[]) => ranges.some((r) => a <= r.end && r.start <= b);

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
  const s = parse((onPick ? view : start.slice(0, 7)) + "-01");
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
    <div className={`cal${months > 1 ? " cal--multi" : ""}`} role={onPick ? "group" : "img"} aria-label={`${MON[m0]} ${y0} calendar, ${start} to ${end} selected`}>
      {months > 1 ? <div className="cal__months">{Array.from({ length: months }, (_, k) => month(k))}</div> : month(0)}
      {taken.length > 0 && <p className="cal__key"><i />Already lent out</p>}
      {events.length > 0 && (
        <div className="cal__events">
          {events.map((e) => { const d = parse(e.date); return (
            <div className="cal__ev" key={e.date + e.title}>
              <span className="cal__date"><b>{d.getUTCDate()}</b><i>{MON[d.getUTCMonth()]}</i></span>
              <span><span className="t">{e.title}</span><br /><span className="s">{e.sub}</span></span>
            </div>
          ); })}
        </div>
      )}
    </div>
  );
}

const LOG: Record<string, [string, keyof typeof PATHS]> = {
  notification: ["Message sent", "send"], reminder: ["Reminder sent", "clock"],
  delivery_failed: ["Message failed", "alert"], workflow_error: ["Workflow error", "alert"],
};

// The hero's exchange, for a real loan: the ask, the date check, the answer, then what the automation did.
/** A note left with a step, quoted inside its message. */
const Note = ({ text }: { text?: string }) => (text ? <q className="msg__note">{text}</q> : null);

// The loan as a conversation: every step with when it happened and the note left with it. Notes are shared by both sides.
export function LoanThread({ loan, side, children }: { loan: LoanView; side: "owner" | "borrower" | "admin"; children?: ReactNode }) {
  const who = side === "borrower" ? "You" : loan.borrowerName;
  const owner = side === "owner" ? "You" : loan.ownerName;
  const tool = loan.toolName.toLowerCase();
  const steps = loan.steps ?? [{ status: "requested", at: loan.requestedAt }];
  const asked = steps.find((s) => s.status === "requested");
  // older loans recorded no step for their answer: show the current status undated
  const later = steps.filter((s) => s.status !== "requested");
  if (loan.status !== "requested" && !later.some((s) => s.status === loan.status)) later.push({ status: loan.status, at: 0 });
  const ADMIN_SAID: Record<string, string> = {
    approved: "An admin approved it. Both of you have been told.", declined: "An admin declined this request.",
    returned: `An admin marked the ${tool} returned.`, cancelled: "An admin cancelled it. Both of you have been told.",
  };
  const said: Record<string, [string, string]> = {
    approved: ["ok", `${owner} approved it. ${side === "borrower" ? "Collect it" : `${loan.borrowerName} has been told`}, and a reminder goes out each morning if it is late.`],
    declined: ["no", `${owner} declined this request.`],
    returned: ["ok", `Returned. The ${tool} is back on the shelf.`],
    cancelled: ["no", side === "borrower" ? "You cancelled this request." : "This request was cancelled."],
    expired: ["no", `No answer before ${shortDate(loan.startDate)}, so the request expired.`],
  };
  return (
    <div className="thread">
      <div className="msg me">{who} asked to borrow the {tool} {loan.startDate === loan.endDate ? `on ${shortDate(loan.startDate)}` : `from ${shortDate(loan.startDate)} to ${shortDate(loan.endDate)}`}.
        <Note text={asked?.note} /><small><When at={asked?.at ?? loan.requestedAt} /></small></div>
      <div className="check"><Icon name="check" />Dates checked: free, no overlapping loans</div>
      {loan.status === "requested" && children}
      {later.map((s, i) => {
        // loans.override marks its steps "By an admin"; say so instead of crediting the owner or borrower
        const admin = s.note?.match(/^By an admin(?:: (.*)|.)$/s);
        const [tone, text] = admin ? [said[s.status]?.[0] ?? "ok", ADMIN_SAID[s.status] ?? `An admin set it to ${s.status}.`] : said[s.status] ?? ["ok", s.status];
        return (
          <div key={i} className={`msg ${tone}`}>{text}<Note text={admin ? admin[1] : s.note} />{s.at > 0 && <small><When at={s.at} /></small>}</div>
        ); })}
      {loan.status !== "requested" && children}
      {loan.status !== "requested" && loan.activity.length > 0 && (
        <ul className="log" aria-label="Automation activity">
          {loan.activity.map((a, i) => {
            const [title, icon] = LOG[a.kind] ?? [a.kind.replace("_", " "), "send"];
            const bad = a.status === "failed";
            return (
              <li key={i}>
                <span className={`ico${bad ? " bad" : ""}`}><Icon name={icon} /></span>
                <span><b>{title}</b> <span>· {a.detail ?? a.status}</span></span>
                <When at={a.at} />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** An optional note sent with an answer, a return or a request. */
export function NoteField({ value, onChange, label, placeholder }: { value: string; onChange: (v: string) => void; label: string; placeholder: string }) {
  return (
    <label className="note-in"><small>{label}</small>
      <textarea rows={2} maxLength={500} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} /></label>
  );
}

// The search bar of every list page: a text box, then the page's own filters as segments.
export function FindBar({ q, onQ, label = "Search", placeholder, onClear, children }: {
  q: string; onQ: (q: string) => void; label?: string; placeholder: string; onClear?: () => void; children?: ReactNode;
}) {
  return (
    <div className="filters">
      <div className="find" role="search">
        <label className="find__seg find__q"><small>{label}</small>
          <span className="find__in"><Icon name="search" /><input type="search" placeholder={placeholder} value={q} onChange={(e) => onQ(e.target.value)} /></span></label>
        {children}
      </div>
      {onClear && <button type="button" className="link" onClick={onClear}>Clear all</button>}
    </div>
  );
}

/** Previous and Next over server pages: Convex pages by cursor, so there is no "jump to page 7". */
export function Pager({ at, from, count, total, hasNext, onPrev, onNext }: {
  at: number; from: number; count: number; total: number | null; hasNext: boolean; onPrev: () => void; onNext: () => void;
}) {
  return (
    <nav className="pager" aria-label="Pages">
      <span className="muted">{count === 0 && at === 0 ? "Nothing matches" : `Showing ${from + 1}–${from + count}${total !== null ? ` of ${total}` : ""}`}</span>
      <span className="spacer" />
      <button type="button" className="pager__prev" aria-label="Previous page" disabled={at === 0} onClick={onPrev}><Icon name="chevron" /></button>
      <span className="muted pager__at">Page {at + 1}</span>
      <button type="button" aria-label="Next page" disabled={!hasNext} onClick={onNext}><Icon name="chevron" /></button>
    </nav>
  );
}

type Paged = { page: unknown[]; isDone: boolean; continueCursor: string; total: number | null };

/**
 * One page of a list Convex searches, filters and pages. Previous/Next walk a stack of cursors; any change to the
 * arguments (a search, a filter, a sort) starts again at page 1. The last page stays on screen while the next loads.
 */
export function useServerPage<Q extends FunctionReference<"query">>(query: Q, args: Omit<FunctionArgs<Q>, "paginationOpts"> | "skip", size: number) {
  type R = FunctionReturnType<Q> & Paged;
  const key = JSON.stringify(args);
  const [walk, setWalk] = useState<{ key: string; cursors: (string | null)[]; counts: number[] }>({ key, cursors: [null], counts: [] });
  const w = walk.key === key ? walk : { key, cursors: [null], counts: [] };
  const res: R | undefined = useQuery(query, ...([args === "skip" ? "skip" : { ...args, paginationOpts: { numItems: size, cursor: w.cursors.at(-1)! } }] as never));
  const last = useRef<R | undefined>(undefined);
  if (res !== undefined) last.current = res;
  const data = res ?? last.current;
  const at = w.cursors.length - 1;
  const pager = data && (
    <Pager at={at} from={w.counts.reduce((a, b) => a + b, 0)} count={data.page.length} total={data.total} hasNext={!data.isDone}
      onPrev={() => setWalk({ key, cursors: w.cursors.slice(0, -1), counts: w.counts.slice(0, -1) })}
      onNext={() => setWalk({ key, cursors: [...w.cursors, data.continueCursor], counts: [...w.counts, data.page.length] })} />
  );
  return { data, loading: res === undefined, pager };
}
