import Link from "next/link";
import { Key, ToolCalendar } from "@/components/charts";
import { Avatar, Icon, Status } from "@/components/ui";
import { trust } from "@/convex/lib/standing";
import { dayRange, shortDate, stamp } from "@/lib/dates";
import { plural } from "@/lib/format";
import { tallyRows, type Borrower, type HistoryRow } from "../_lib/history";
import { BorrowerNote } from "./BorrowerNote";

const Stat = ({ n, label, bad }: { n: number; label: string; bad?: boolean }) => (
  <div className={`stat${bad ? " bad" : ""}`}><b>{n}</b><span>{label}</span></div>
);

/** One borrower: standing, private note, counts, on-time meter, per-tool table, calendar and timeline. */
export function BorrowerDetail({ person, rows }: { person: Borrower; rows: HistoryRow[] }) {
  const standing = trust(person);
  const first = rows[rows.length - 1];
  return (
    <section className="people__detail" aria-label={person.name}>
      <header className="person">
        <Avatar name={person.name} lg />
        <div><h2>{person.name}</h2><p className="muted">{first ? `Borrowing from you since ${shortDate(first.loan.startDate)}` : " "}</p></div>
        <span className="spacer" />
        <Status kind={standing.kind}>{standing.label}</Status>
      </header>

      <BorrowerNote key={person.borrowerId} borrowerId={person.borrowerId} name={person.name} note={person.note} at={person.noteAt} />

      <div className="person__stats">
        <Stat n={person.loans} label="Loans" />
        <Stat n={person.early} label="Early" />
        <Stat n={person.onTime} label="On time" />
        <Stat n={person.late} label="Late" bad={person.late > 0} />
        <Stat n={person.overdue} label="Overdue now" bad={person.overdue > 0} />
      </div>
      {standing.pct !== undefined && <OnTimeMeter person={person} pct={standing.pct} />}

      <section><h3>By tool</h3><ByTool rows={rows} /></section>
      <section><h3>Calendar</h3><ToolCalendar key={person.borrowerId} loans={rows.map((r) => r.loan)} person /></section>
      <section><h3>Timeline</h3><Timeline rows={rows} /></section>
    </section>
  );
}

function OnTimeMeter({ person: p, pct }: { person: Borrower; pct: number }) {
  const good = p.early + p.onTime, bad = p.late + p.overdue;
  return (
    <figure className="chart person__meter">
      <figcaption className="chart__head"><b>{pct}% back on time or early</b>
        <span className="muted">{p.daysLate ? `${plural(p.daysLate, "day")} late in all` : "never late"}</span>
        <span className="spacer" />
        <Key items={[["out", "On time or early"], ["late", "Late"]]} />
      </figcaption>
      <div className="meter" role="img" aria-label={`${good} on time, ${bad} late`}>
        {good > 0 && <i className="out" style={{ flex: good }} />}
        {bad > 0 && <i className="late" style={{ flex: bad }} />}
      </div>
    </figure>
  );
}

function ByTool({ rows }: { rows: HistoryRow[] }) {
  return (
    <table className="bytool">
      <thead><tr><th>Tool</th><th>Loans</th><th>Early</th><th>On time</th><th>Late</th></tr></thead>
      <tbody>
        {[...Map.groupBy(rows, (r) => r.loan.toolName)].map(([tool, toolRows]) => {
          const t = tallyRows(toolRows);
          const late = t.late + t.overdue;
          return (
            <tr key={tool}>
              <td>{tool}</td><td>{t.loans}</td><td>{t.early || "–"}</td><td>{t.onTime || "–"}</td>
              <td className={late ? "bad" : ""}>{late ? `${late} (${plural(t.daysLate, "day")})` : "–"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Timeline({ rows }: { rows: HistoryRow[] }) {
  return (
    <ol className="timeline">
      {rows.map(({ loan, outcome }) => (
        <li key={loan._id}>
          <Link href={`/incoming?loan=${loan._id}`}>
            <span className={`timeline__dot ${outcome.k}`} aria-hidden="true" />
            <span className="cell">
              <b>{loan.toolName}</b>
              <small>{dayRange(loan.startDate, loan.endDate)} · asked {stamp(loan.requestedAt)}{loan.returnedAt ? ` · back ${stamp(loan.returnedAt)}` : ""}</small>
              {loan.steps.filter((s) => s.note).map((s, i) => <small key={i} className="timeline__note">“{s.note}” · {stamp(s.at)}</small>)}
            </span>
            <span className={`timeline__o ${outcome.k}`}>{outcome.text}</span>
            <Icon name="chevron" />
          </Link>
        </li>
      ))}
    </ol>
  );
}
