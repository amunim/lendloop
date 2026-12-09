"use client";

import { useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import Loading from "@/app/(app)/loading";
import { Avatar, Calendar, Drawer, DrawerHead, FindBar, Icon, LoanThread, NoteField, Select, Status, useServerPage } from "@/components/ui";
import { stamp, dayRange } from "@/lib/dates";
import { loanState, type LoanView } from "@/lib/loans";

type Side = "owner" | "borrower" | "admin";
type State = "requested" | "approved" | "due" | "overdue" | "returned" | "declined" | "expired" | "cancelled";
const PAGE = 12;
const STATES: { value: State | ""; label: string }[] = [
  { value: "", label: "Any status" }, { value: "requested", label: "Requested" }, { value: "approved", label: "Approved" }, { value: "due", label: "Due today" },
  { value: "overdue", label: "Overdue" }, { value: "returned", label: "Returned" }, { value: "declined", label: "Declined" }, { value: "expired", label: "Expired" }, { value: "cancelled", label: "Cancelled" },
];
const COLS = "24px minmax(0, 1.2fr) minmax(0, 1.2fr) minmax(0, 1fr) 120px 16px";

// A loan list Convex searches, filters and pages; a row opens the request in the drawer: the thread, its answer and the calendar.
export default function LoanBoard({ title, note, side, empty, error, actions, tabs, icon, initial }: {
  title: string; note: string; side: Side; empty: ReactNode; error?: string;
  actions?: (l: LoanView, note: string) => ReactNode; tabs?: ReactNode; icon?: ReactNode; initial?: string | null;
}) {
  const [picked, setPicked] = useState<string | null>(initial ?? null); // a loan linked from a calendar opens straight away
  const [q, setQ] = useState("");
  const [state, setState] = useState<State | "">("");
  const { data, pager } = useServerPage(api.loans.list, { side: side === "admin" ? "all" : side, q: q || undefined, state: state || undefined }, PAGE);
  const onPage = data?.page.find((l) => l._id === picked);
  // a linked loan that isn't on this page is read on its own
  const linked = useQuery(api.loans.one, picked && data && !onPage ? { loanId: picked as Id<"loans"> } : "skip");
  if (data === undefined) return <Loading />;
  const open = onPage ?? linked ?? undefined;
  const rows = data.page;
  const who = (l: LoanView) => (side === "owner" ? l.borrowerName : l.ownerName);
  const filtered = !!(q || state);

  return (
    <div className="table" style={{ "--cols": COLS } as React.CSSProperties}>
      <div className="head">{icon}<div><h1>{title}</h1><p>{note} {data.total !== null && <span className="count">{data.total} {filtered ? "match" : "in all"}</span>}</p></div>{tabs}</div>
      {error && !open && <p className="error state">{error}</p>}
      {!filtered && rows.length === 0 ? typeof empty === "string" ? <p className="empty">{empty}</p> : empty : <>
        <FindBar q={q} onQ={setQ} label={side === "owner" ? "Borrower or tool" : side === "borrower" ? "Lender or tool" : "Person or tool"} placeholder="Name, drill, ladder…"
          onClear={filtered ? () => { setQ(""); setState(""); } : undefined}>
          <label className="find__seg"><small>Status</small><Select label="Status" value={state} options={STATES} onChange={setState} /></label>
        </FindBar>
        <div className="cols" aria-hidden="true"><span /><span>{side === "owner" ? "Borrower" : side === "borrower" ? "Lender" : "Lender → borrower"}</span><span>Tool</span><span>Dates</span><span>Status</span><span /></div>
        <ul className="rows">
          {rows.map((l) => {
            const [label, kind] = loanState(l);
            return (
              <li key={l._id}>
                <button type="button" onClick={() => setPicked(l._id)} aria-haspopup="dialog"
                  className={`row${side === "owner" && l.status === "requested" ? " new" : ""}`}>
                  <Avatar name={who(l)} />
                  <span className="cell"><b>{side === "admin" ? `${l.ownerName} → ${l.borrowerName}` : who(l)}</b><small>asked {stamp(l.requestedAt)}</small></span>
                  <span className="cell opt"><b>{l.toolName}</b>{l.toolDescription && <small>{l.toolDescription}</small>}</span>
                  <span className="muted opt">{dayRange(l.startDate, l.endDate)}</span>
                  <Status kind={kind}>{label}</Status>
                  <span className="go opt"><Icon name="chevron" /></span>
                </button>
              </li>
            );
          })}
        </ul>
        {pager}
      </>}

      <Drawer open={!!open} onClose={() => setPicked(null)} label={open ? `${open.toolName} request` : title}>
        {/* keyed by status: once a step is taken the note box starts empty again */}
        {open && <Detail key={open._id + open.status} loan={open} side={side} error={error} onClose={() => setPicked(null)} actions={actions} />}
      </Drawer>
    </div>
  );
}

function Detail({ loan, side, error, onClose, actions }: { loan: LoanView; side: Side; error?: string; onClose: () => void; actions?: (l: LoanView, note: string) => ReactNode }) {
  const [note, setNote] = useState("");
  const acts = actions?.(loan, note);
  const hint = loan.status === "approved" ? "How did it come back? Anything to remember." : side === "borrower" ? "Why you're cancelling (optional)." : "Pick-up details, or why not.";
  const [label, kind] = loanState(loan);
  const other = side === "owner" ? loan.borrowerName : loan.ownerName;
  const line = side === "owner" ? `Requested by ${loan.borrowerName}` : side === "borrower" ? `Lent by ${loan.ownerName}` : `${loan.ownerName} lends to ${loan.borrowerName}`;
  const events = [
    { date: loan.startDate, title: `${loan.toolName} to ${loan.borrowerName}`, sub: "Pick up from " + loan.ownerName },
    { date: loan.endDate, title: "Due back", sub: "A reminder goes out each morning it is late" },
  ];
  return <>
    <DrawerHead icon={<Avatar name={other} lg />} title={loan.toolName} sub={line} side={<Status kind={kind}>{label}</Status>} onClose={onClose} />
    <div className="drawer__main">
      {loan.toolDescription && <p className="desc muted">{loan.toolDescription}</p>}
      <LoanThread loan={loan} side={side}>
        {acts && <>
          <NoteField label={side === "admin" ? `Admin note to ${loan.ownerName} and ${loan.borrowerName} (optional)` : `Note to ${side === "owner" ? loan.borrowerName : loan.ownerName} (optional)`} value={note} onChange={setNote} placeholder={hint} />
          <div className="acts">{acts}</div>
        </>}
      </LoanThread>
      {error && <p className="error">{error}</p>}
      <Calendar start={loan.startDate} end={loan.endDate} events={events} />
    </div>
  </>;
}
