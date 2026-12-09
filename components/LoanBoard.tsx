"use client";

import { useState, type ReactNode } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import Loading from "@/app/(app)/loading";
import { Avatar, Calendar, Cell, Count, Drawer, DrawerHead, LoanStatus, NoteField, PageHead, SearchBar, Select, TablePage, TableRow, useServerPage } from "@/components/ui";
import { LoanThread } from "./LoanThread";
import { stamp, dayRange } from "@/lib/dates";
import type { LoanView } from "@/lib/loans";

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

  const clear = () => { setQ(""); setState(""); };
  const person = side === "owner" ? "Borrower" : side === "borrower" ? "Lender" : "Lender → borrower";

  return (
    <TablePage cols={COLS} error={open ? "" : error}
      head={<PageHead icon={icon} title={title} note={note} count={<Count total={data.total} filtered={filtered} />}>{tabs}</PageHead>}
      empty={!filtered && rows.length === 0 && empty}
      search={
        <SearchBar q={q} onQ={setQ} label={side === "admin" ? "Person or tool" : `${person} or tool`} placeholder="Name, drill, ladder…" onClear={filtered ? clear : undefined}>
          <label className="find__seg"><small>Status</small><Select label="Status" value={state} options={STATES} onChange={setState} /></label>
        </SearchBar>
      }
      columns={["", person, "Tool", "Dates", "Status", ""]}
      rows={rows.map((l) => (
        <TableRow key={l._id} onOpen={() => setPicked(l._id)} highlight={side === "owner" && l.status === "requested"}>
          <Avatar name={who(l)} />
          <Cell title={side === "admin" ? `${l.ownerName} → ${l.borrowerName}` : who(l)} sub={`asked ${stamp(l.requestedAt)}`} />
          <Cell className="opt" title={l.toolName} sub={l.toolDescription} />
          <span className="muted opt">{dayRange(l.startDate, l.endDate)}</span>
          <LoanStatus loan={l} />
        </TableRow>
      ))}
      pager={pager}>
      <Drawer open={!!open} onClose={() => setPicked(null)} label={open ? `${open.toolName} request` : title}>
        {/* keyed by status: once a step is taken the note box starts empty again */}
        {open && <Detail key={open._id + open.status} loan={open} side={side} error={error} onClose={() => setPicked(null)} actions={actions} />}
      </Drawer>
    </TablePage>
  );
}

function Detail({ loan, side, error, onClose, actions }: { loan: LoanView; side: Side; error?: string; onClose: () => void; actions?: (l: LoanView, note: string) => ReactNode }) {
  const [note, setNote] = useState("");
  const acts = actions?.(loan, note);
  const hint = loan.status === "approved" ? "How did it come back? Anything to remember." : side === "borrower" ? "Why you're cancelling (optional)." : "Pick-up details, or why not.";
  const other = side === "owner" ? loan.borrowerName : loan.ownerName;
  const line = side === "owner" ? `Requested by ${loan.borrowerName}` : side === "borrower" ? `Lent by ${loan.ownerName}` : `${loan.ownerName} lends to ${loan.borrowerName}`;
  const events = [
    { date: loan.startDate, title: `${loan.toolName} to ${loan.borrowerName}`, sub: "Pick up from " + loan.ownerName },
    { date: loan.endDate, title: "Due back", sub: "A reminder goes out each morning it is late" },
  ];
  return <>
    <DrawerHead icon={<Avatar name={other} lg />} title={loan.toolName} sub={line} side={<LoanStatus loan={loan} />} onClose={onClose} />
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
