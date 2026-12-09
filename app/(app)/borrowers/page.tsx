"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { errorMessage } from "@/lib/format";
import { api } from "@/convex/_generated/api";
import Loading from "@/app/(app)/loading";
import { Key, ToolCalendar } from "@/components/charts";
import { Avatar, FindBar, Icon, NoteField, PageIcon, Select, Status, When, dayRange, shortDate, stamp, useServerPage } from "@/components/ui";
import { todayUtc } from "@/convex/lib/dates";
import { outcomeOf, tally as tallyOf, trust, type OutcomeKind } from "@/convex/lib/standing";
import type { Id } from "@/convex/_generated/dataModel";

type Outcome = { k: OutcomeKind; days: number; text: string };
type LoanLike = { status: string; startDate: string; endDate: string; returnedAt?: number };
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** How one loan went (the server's rule, lib/standing), in words. */
function outcome(l: LoanLike, today: string): Outcome | null {
  const o = outcomeOf(l, today);
  if (!o) return null;
  const text = { early: `Back ${plural(o.days, "day")} early`, late: `Back ${plural(o.days, "day")} late`, "on-time": "Back on time",
    overdue: `${plural(o.days, "day")} overdue`, out: `Out until ${shortDate(l.endDate)}`, booked: "Booked", asked: "Asked, waiting for you" }[o.k];
  return { ...o, text };
}
const tally = (rows: { o: Outcome }[]) => tallyOf(rows.map((r) => r.o));

export default function Borrowers() {
  const [picked, setPicked] = useState<Id<"users"> | null>(null);
  const [q, setQ] = useState("");
  const [standing, setStanding] = useState("");
  const today = todayUtc();
  // Convex pages the owner's borrowers (one row per person, standing kept up to date by every loan write).
  const { data, pager } = useServerPage(api.borrowers.list,
    standing === "waiting" ? { q: q || undefined, waiting: true } : { q: q || undefined, standing: standing || undefined }, 10);
  const people = data?.page ?? [];
  const sel = people.find((x) => x.borrowerId === picked) ?? people[0];
  const loans = useQuery(api.borrowers.detail, sel ? { borrowerId: sel.borrowerId } : "skip");
  if (data === undefined) return <Loading />;
  const filtered = !!(q || standing);
  const standings = [{ value: "", label: "Anyone" },
    ...(data.waiting || standing === "waiting" ? [{ value: "waiting", label: `Waiting for your answer (${data.waiting})` }] : []),
    ...data.standings.map((x) => ({ value: x, label: x }))];
  const rows = (loans ?? []).flatMap((l) => { const o = outcome(l, today); return o ? [{ l, o }] : []; })
    .sort((a, b) => b.l.startDate.localeCompare(a.l.startDate));
  const p = sel && { id: sel.borrowerId, name: sel.name, t: sel, trust: trust(sel), rows };

  return (
    <div className="table">
      <div className="head">
        <PageIcon name="people" />
        <div><h1>Borrowers</h1><p>Everyone who has borrowed from you, and how it went. {data.total !== null && <span className="count">{data.total} {filtered ? "match" : "people"}</span>}</p></div>
      </div>
      {!p && !filtered ? <p className="empty">No one has borrowed from you yet.</p> : <>
        <FindBar q={q} onQ={setQ} label="Borrower" placeholder="Name…" onClear={filtered ? () => { setQ(""); setStanding(""); } : undefined}>
          <label className="find__seg"><small>Standing</small><Select label="Standing" value={standing} options={standings} onChange={setStanding} /></label>
        </FindBar>
        {!p ? <p className="empty">Nobody matches.</p> : <div className="people">
          <ul className="people__list" aria-label="Borrowers">
            {people.map((x) => { const tr = trust(x); return (
              <li key={x._id}>
                <button type="button" className={x.borrowerId === p.id ? "on" : ""} aria-current={x.borrowerId === p.id || undefined} onClick={() => setPicked(x.borrowerId)}>
                  <Avatar name={x.name} />
                  <span className="cell"><b>{x.name}{x.waiting && <i className="ping" title="Waiting for your answer" />}</b><small>{x.loans ? plural(x.loans, "loan") : `asked ${plural(x.asked, "time")}, nothing lent yet`}{x.late + x.overdue ? ` · ${x.late + x.overdue} late` : ""}</small></span>
                  <Status kind={tr.kind}>{tr.label}</Status>
                </button>
              </li>
            ); })}
          </ul>

          <section className="people__detail" aria-label={p.name}>
            <header className="person">
              <Avatar name={p.name} lg />
              <div><h2>{p.name}</h2><p className="muted">{p.rows.length ? `Borrowing from you since ${shortDate(p.rows[p.rows.length - 1].l.startDate)}` : " "}</p></div>
              <span className="spacer" />
              <Status kind={p.trust.kind}>{p.trust.label}</Status>
            </header>

            <BorrowerNote key={p.id} borrowerId={p.id} name={p.name} note={sel.note} at={sel.noteAt} />

            <div className="person__stats">
              <Stat n={p.t.loans} label="Loans" />
              <Stat n={p.t.early} label="Early" />
              <Stat n={p.t.onTime} label="On time" />
              <Stat n={p.t.late} label="Late" bad={p.t.late > 0} />
              <Stat n={p.t.overdue} label="Overdue now" bad={p.t.overdue > 0} />
            </div>
            {p.trust.pct !== undefined && (
              <figure className="chart person__meter">
                <figcaption className="chart__head"><b>{p.trust.pct}% back on time or early</b>
                  <span className="muted">{p.t.daysLate ? `${plural(p.t.daysLate, "day")} late in all` : "never late"}</span>
                  <span className="spacer" />
                  <Key items={[["out", "On time or early"], ["late", "Late"]]} />
                </figcaption>
                <div className="meter" role="img" aria-label={`${p.t.early + p.t.onTime} on time, ${p.t.late + p.t.overdue} late`}>
                  {p.t.early + p.t.onTime > 0 && <i className="out" style={{ flex: p.t.early + p.t.onTime }} />}
                  {p.t.late + p.t.overdue > 0 && <i className="late" style={{ flex: p.t.late + p.t.overdue }} />}
                </div>
              </figure>
            )}

            <section>
              <h3>By tool</h3>
              <table className="bytool">
                <thead><tr><th>Tool</th><th>Loans</th><th>Early</th><th>On time</th><th>Late</th></tr></thead>
                <tbody>
                  {[...Map.groupBy(p.rows, (r) => r.l.toolName)].map(([tool, rows]) => {
                    const t = tally(rows);
                    return (
                      <tr key={tool}>
                        <td>{tool}</td><td>{t.loans}</td><td>{t.early || "–"}</td><td>{t.onTime || "–"}</td>
                        <td className={t.late + t.overdue ? "bad" : ""}>{t.late + t.overdue ? `${t.late + t.overdue} (${plural(t.daysLate, "day")})` : "–"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>

            <section><h3>Calendar</h3><ToolCalendar key={p.id} loans={p.rows.map((r) => r.l)} person /></section>

            <section>
              <h3>Timeline</h3>
              <ol className="timeline">
                {p.rows.map(({ l, o }) => (
                  <li key={l._id}>
                    <Link href={`/incoming?loan=${l._id}`}>
                      <span className={`timeline__dot ${o.k}`} aria-hidden="true" />
                      <span className="cell"><b>{l.toolName}</b><small>{dayRange(l.startDate, l.endDate)} · asked {stamp(l.requestedAt)}{l.returnedAt ? ` · back ${stamp(l.returnedAt)}` : ""}</small>
                        {l.steps.filter((x) => x.note).map((x, i) => <small key={i} className="timeline__note">“{x.note}” · {stamp(x.at)}</small>)}</span>
                      <span className={`timeline__o ${o.k}`}>{o.text}</span>
                      <Icon name="chevron" />
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          </section>
        </div>}
        {pager}
      </>}
    </div>
  );
}

const Stat = ({ n, label, bad }: { n: number; label: string; bad?: boolean }) => (
  <div className={`stat${bad ? " bad" : ""}`}><b>{n}</b><span>{label}</span></div>
);

/** The owner's private note about a borrower: saved on their Borrowers row, never shown to them. */
function BorrowerNote({ borrowerId, name, note, at }: { borrowerId: Id<"users">; name: string; note?: string; at?: number }) {
  const save = useMutation(api.borrowers.setNote);
  const [text, setText] = useState(note ?? "");
  const [state, setState] = useState<"" | "saving" | "saved" | string>("");
  const dirty = text.trim() !== (note ?? "");
  return (
    <form className="person__note" onSubmit={async (e) => {
      e.preventDefault(); setState("saving");
      try { await save({ borrowerId, note: text }); setState("saved"); } catch (err) { setState(errorMessage(err)); }
    }}>
      <NoteField label={`Your note on ${name}. Only you see it.`} value={text} onChange={(v) => { setText(v); setState(""); }} placeholder="Returns things clean, prefers mornings…" />
      <div className="acts">
        <small className={state && !["saving", "saved"].includes(state) ? "error" : "muted"}>
          {state === "saved" ? "Saved." : state === "saving" ? "Saving…" : state || (at ? <>Last edited <When at={at} /></> : null)}</small>
        <button disabled={!dirty || state === "saving"}>Save note</button>
      </div>
    </form>
  );
}
