"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import Loading from "@/app/(app)/loading";
import ToolForm from "@/components/ToolForm";
import { Confirm, Drawer, DrawerHead, EmptyState, FindBar, Icon, PageIcon, Select, useServerPage } from "@/components/ui";
import { todayUtc } from "@/convex/lib/dates";
import { errorMessage } from "@/lib/format";
import { STATE_OPTIONS, type Listing, type ListingState } from "./_lib/listing";
import { ListingRow } from "./_components/ListingRow";
import { ListingDetail } from "./_components/ListingDetail";

const COLS = "32px minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, .7fr) 160px minmax(0, 1.4fr) 16px";

// The tools I lend: a searchable table, a drawer per tool, and the forms to add, edit and delete.
export default function MyListings() {
  const remove = useMutation(api.tools.remove);
  const [q, setQ] = useState("");
  const [state, setState] = useState<ListingState | "">("");
  const { data, pager } = useServerPage(api.tools.mine, { q: q || undefined, state: state || undefined }, 10);
  const [open, setOpen] = useState<Listing | "new" | null>(null);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  if (data === undefined) return <Loading />;
  const today = todayUtc();
  const filtered = !!(q || state);
  // the open tool, fresh from this page if it is on it, else as it was when opened
  const tool = open && open !== "new" ? data.page.find((t) => t._id === open._id) ?? open : null;
  const close = () => { setOpen(null); setError(""); setEditing(false); };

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
          <label className="find__seg"><small>Status</small><Select label="Status" value={state} options={STATE_OPTIONS} onChange={setState} /></label>
        </FindBar>
        <div className="cols" aria-hidden="true"><span /><span>Tool</span><span>Shelf</span><span>Condition</span><span>Status</span><span>With</span><span /></div>
        <ul className="rows">
          {data.page.map((t) => <ListingRow key={t._id} t={t} today={today} onOpen={() => setOpen(t)} />)}
        </ul>
        {pager}
      </>}

      <Drawer open={open !== null} onClose={close} label={tool?.name ?? "List a tool"}>
        {tool ? <ListingDetail tool={tool} today={today} error={error} onClose={close} onEdit={() => setEditing(true)} onDelete={() => setDeleting(true)} />
          : <>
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
