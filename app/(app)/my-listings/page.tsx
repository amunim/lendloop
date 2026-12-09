"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { api } from "@/convex/_generated/api";
import Loading from "@/app/(app)/loading";
import type { Id } from "@/convex/_generated/dataModel";
import ToolForm from "@/components/ToolForm";
import { ToolCalendar, ToolWeeks } from "@/components/charts";
import { Avatar, CatIcon, Confirm, FindBar, Select, useServerPage, Drawer, EmptyState, PageIcon, DrawerHead, Icon, Status, dayRange, loanState, shortDate, when, type LoanView, avail } from "@/components/ui";
import { daysBetween, todayUtc } from "@/convex/lib/dates";
import { CATEGORY_LABELS, errorMessage } from "@/lib/format";

const PAGE = 10;
const COLS = "32px minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, .7fr) 160px minmax(0, 1.4fr) 16px";
type State = "available" | "reserved" | "on_loan" | "overdue";
const STATES: { value: State | ""; label: string }[] = [
  { value: "", label: "Any status" }, { value: "available", label: "On the shelf" }, { value: "reserved", label: "Booked" },
  { value: "on_loan", label: "Out" }, { value: "overdue", label: "Overdue" },
];
type Row = NonNullable<FunctionReturnType<typeof api.tools.mine>>["page"][number];

export default function MyListings() {
  const remove = useMutation(api.tools.remove);
  const [open, setOpen] = useState<Id<"tools"> | "new" | null>(null);
  const [opened, setOpened] = useState<Row | null>(null); // kept if the tool leaves the page while open
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [q, setQ] = useState("");
  const [state, setState] = useState<State | "">("");
  const { data, pager } = useServerPage(api.tools.mine, { q: q || undefined, state: state || undefined }, PAGE);
  const loans = useQuery(api.loans.forTool, open && open !== "new" ? { toolId: open } : "skip") ?? [];

  if (data === undefined) return <Loading />;
  const tool = open && open !== "new" ? data.page.find((t) => t._id === open) ?? (opened?._id === open ? opened : undefined) : undefined;
  const today = todayUtc();
  // Days the tool's current loan is past its end date (0 when on time or not out).
  const lateDays = (t: Row) => t.now?.status === "approved" && t.now.endDate < today ? daysBetween(t.now.endDate, today) : 0;
  const chip = (t: Row) => lateDays(t) ? <Status kind="bad">Overdue</Status> : <Status kind={avail(t)[1]}>{avail(t)[0]}</Status>;
  const close = () => { setOpen(null); setError(""); setEditing(false); };
  const filtered = !!(q || state);

  async function del(id: Id<"tools">) {
    setError("");
    try { await remove({ toolId: id }); close(); } catch (e) { setError(errorMessage(e)); }
  }

  return (
    <div className="table" style={{ "--cols": COLS } as React.CSSProperties}>
      <div className="head">
        <PageIcon name="list" />
        <div><h1>My listings</h1><p>The tools you lend. {data.total !== null && <span className="count">{data.total} {filtered ? "match" : "listed"}</span>}</p></div>
        <span className="spacer" />
        <button className="primary" onClick={() => setOpen("new")}><Icon name="plus" />List a tool</button>
      </div>
      {!filtered && data.page.length === 0 ? (
        <EmptyState icon="list" title="Your shelf is empty"
          text="List something you rarely use: a drill, a ladder, a tent. One tool is enough to start lending to the street."
          steps={[["plus", "Add a tool and its condition"], ["people", "Neighbours ask for dates"], ["check", "You approve, LendLoop tells them"]]}>
          <button className="primary" onClick={() => setOpen("new")}><Icon name="plus" />List your first tool</button>
        </EmptyState>
      ) : <>
        <FindBar q={q} onQ={setQ} label="Tool" placeholder="Drill, ladder, mixer…" onClear={filtered ? () => { setQ(""); setState(""); } : undefined}>
          <label className="find__seg"><small>Status</small><Select label="Status" value={state} options={STATES} onChange={setState} /></label>
        </FindBar>
        <div className="cols" aria-hidden="true"><span /><span>Tool</span><span>Shelf</span><span>Condition</span><span>Status</span><span>With</span><span /></div>
        <ul className="rows">
          {data.page.map((t) => {
            const now = t.now;
            const late = lateDays(t);
            return (
              <li key={t._id}>
                <button type="button" className="row" onClick={() => { setOpen(t._id); setOpened(t); }} aria-haspopup="dialog">
                  <CatIcon cat={t.category} />
                  <span className="cell"><b>{t.name}</b><small>{t.description}</small></span>
                  <span className="muted opt">{CATEGORY_LABELS[t.category]}</span>
                  <span className="muted opt">{t.condition}</span>
                  {chip(t)}
                  <span className="opt">{now ? <span className="who"><Avatar name={now.borrowerName} /><span className="cell"><b>{now.borrowerName}</b><small className={late ? "late" : ""}>{late ? `${late} day${late === 1 ? "" : "s"} late · due ${shortDate(now.endDate)}` : now.status === "approved" ? `until ${shortDate(now.endDate)}` : `asked for ${dayRange(now.startDate, now.endDate)}`}</small></span></span> : <span className="muted">Nobody</span>}</span>
                  <span className="go opt"><Icon name="chevron" /></span>
                </button>
              </li>
            );
          })}
        </ul>
        {pager}
      </>}

      <Drawer open={open !== null} onClose={close} label={tool?.name ?? "List a tool"}>
        {tool ? <>
          <DrawerHead icon={<CatIcon cat={tool.category} lg />} title={tool.name} sub={`${CATEGORY_LABELS[tool.category]} · ${tool.condition}`}
            side={chip(tool)} onClose={close} />
          <div className="drawer__main">
            <dl className="facts">
              <div><dt>Shelf</dt><dd><CatIcon cat={tool.category} />{CATEGORY_LABELS[tool.category]}</dd></div>
              <div><dt>Condition</dt><dd>{tool.condition}</dd></div>
              <div><dt>Listed</dt><dd>{when(tool._creationTime)}</dd></div>
              <div><dt>Times lent</dt><dd>{loans.filter((l) => l.status === "approved" || l.status === "returned").length}</dd></div>
            </dl>
            {tool.description && <p className="desc">{tool.description}</p>}
            <section><h3>Calendar</h3><ToolCalendar loans={loans} /></section>
            <section><h3>Last 12 weeks</h3><ToolWeeks loans={loans} /></section>
            <section><h3>Journey</h3><Journey loans={loans} listedAt={tool._creationTime} /></section>
            {error && <p className="error">{error}</p>}
          </div>
          <footer className="drawer__foot"><button onClick={() => setEditing(true)}><Icon name="edit" />Edit details</button><span className="spacer" /><button className="danger" onClick={() => setDeleting(true)}><Icon name="trash" />Delete listing</button></footer>
        </> : <>
          <DrawerHead icon={<span className="cat lg"><Icon name="plus" /></span>} title="List a tool" sub="Neighbours see it on its shelf right away." onClose={close} />
          <div className="drawer__main"><ToolForm onDone={close} /></div>
        </>}
      </Drawer>

      <Confirm ask={tool && deleting ? { title: `Delete ${tool.name}?`, body: "It leaves every shelf, and pending requests for it are cancelled. This can't be undone.",
        action: "Delete listing", run: () => del(tool._id) } : null} onClose={() => setDeleting(false)} />

      {tool && (
        <Drawer modal open={editing} onClose={() => setEditing(false)} label={`Edit ${tool.name}`}>
          <DrawerHead icon={<span className="cat lg"><Icon name="edit" /></span>} title={`Edit ${tool.name}`} sub="Changes show on every shelf at once." onClose={() => setEditing(false)} />
          <div className="drawer__main"><ToolForm key={tool._id} initial={tool} onDone={() => setEditing(false)} onError={setError} /></div>
        </Drawer>
      )}
    </div>
  );
}

const STEP: Record<string, [string, string, string]> = {
  requested: ["asked to borrow it", "hl", "inbox"], approved: ["has it", "on", "out"], returned: ["brought it back", "", "check"],
  declined: ["was declined", "bad", "x"], cancelled: ["cancelled the request", "", "x"],
};

// Each loan of the tool, newest first, with what LendLoop sent about it; the listing itself at the bottom.
function Journey({ loans, listedAt }: { loans: LoanView[]; listedAt: number }) {
  return (
    <ol className="journey">
      {loans.map((l) => {
        const [verb, dot, icon] = STEP[l.status] ?? [l.status, "", "send"];
        const [label, kind] = loanState(l);
        return (
          <li key={l._id}>
            <span className={`journey__dot ${dot}`}><Icon name={icon} /></span>
            <div className="journey__text">
              <div className="journey__line"><Avatar name={l.borrowerName} /><b>{l.borrowerName}</b><span>{verb}</span><Status kind={kind}>{label}</Status></div>
              <small>{dayRange(l.startDate, l.endDate)} · asked {when(l.requestedAt)}{l.returnedAt ? ` · back ${when(l.returnedAt)}` : ""}</small>
              {l.activity.length > 0 && (
                <ul className="journey__msgs">
                  {l.activity.map((a, i) => <li key={i}><Icon name={a.status === "failed" ? "alert" : a.kind === "reminder" ? "clock" : "send"} />{a.kind === "reminder" ? "Reminder" : a.status === "failed" ? "Message failed" : "Message sent"} · {when(a.at)}</li>)}
                </ul>
              )}
            </div>
          </li>
        );
      })}
      <li>
        <span className="journey__dot on"><Icon name="plus" /></span>
        <div className="journey__text"><div className="journey__line"><b>Listed on the shelf</b></div><small>{when(listedAt)}</small></div>
      </li>
    </ol>
  );
}
