import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import Loading from "@/app/(app)/loading";
import { Avatar, CatIcon, Confirm, DrawerHead, Icon, Status, useServerPage, type Ask } from "@/components/ui";
import { avail } from "@/lib/loans";
import { CATEGORY_LABELS } from "@/lib/format";
import { useRun } from "../_lib/useRun";
import { AdminRow, AdminTable, Count } from "./AdminTable";
import { TrustCard, TrustChip } from "./Trust";

const COLS = "32px minmax(0, 1.8fr) minmax(0, 1fr) minmax(0, 1fr) 150px 16px";

/** Every tool on every shelf; an admin can remove any of them. Editing stays with the owner. */
export function ListingsTab({ tabs }: { tabs: ReactNode }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const { data, pager } = useServerPage(api.tools.all, { q: q.trim() || undefined }, 12);
  const remove = useMutation(api.tools.remove);
  const { error, run } = useRun();
  if (!data) return <Loading />;

  const tool = data.page.find((t) => t._id === picked);
  const close = () => setPicked(null);
  const drawer = tool && <>
    <DrawerHead icon={<CatIcon cat={tool.category} lg />} title={tool.name} sub={`${CATEGORY_LABELS[tool.category]} · ${tool.condition}`}
      side={<Status kind={avail(tool)[1]}>{avail(tool)[0]}</Status>} onClose={close} />
    <div className="drawer__main">
      <dl className="facts">
        <div><dt>Lender</dt><dd><Avatar name={tool.ownerName} />{tool.ownerName}</dd></div>
        <div><dt>Trust</dt><dd><TrustChip trusted={tool.ownerTrusted} /></dd></div>
        <div><dt>Shelf</dt><dd><CatIcon cat={tool.category} />{CATEGORY_LABELS[tool.category]}</dd></div>
        <div><dt>Condition</dt><dd>{tool.condition}</dd></div>
      </dl>
      {tool.description && <p className="desc">{tool.description}</p>}
      {error && <p className="error">{error}</p>}
      <section className="admin-act danger-zone">
        <div>
          <h3>Remove this listing</h3>
          <p className="muted">It leaves every shelf, and any open request or loan for it is cancelled and the borrower told.{" "}
            {tool.mine ? <>It&apos;s yours: <Link className="link" href="/my-listings">edit it in My listings</Link>.</> : <>Only {tool.ownerName} can edit it.</>}</p>
        </div>
        <button className="primary danger" onClick={() => setAsk({
          title: `Remove ${tool.name}?`, body: `It leaves every shelf and ${tool.ownerName}'s open requests and loans for it are cancelled.`,
          action: "Remove listing", run: () => run(async () => { await remove({ toolId: tool._id }); close(); }),
        })}><Icon name="trash" />Remove listing</button>
      </section>
      <TrustCard userId={tool.ownerId} name={tool.ownerName} trusted={tool.ownerTrusted} run={run} />
    </div>
  </>;

  return <>
    <AdminTable cols={COLS} title="Listings" note={<>Every tool on every shelf. <Count total={data.total} searching={!!q} /></>} tabs={tabs}
      columns={["", "Tool", "Shelf", "Lender", "Status", ""]} empty="No tools listed yet." isEmpty={!q && data.page.length === 0}
      q={q} setQ={setQ} placeholder="Tool, lender or shelf…" pager={pager} error={error} drawer={drawer} drawerLabel={tool?.name ?? "Listing"} onClose={close}>
      {data.page.map((t) => {
        const [label, kind] = avail(t);
        return (
          <AdminRow key={t._id} onOpen={() => setPicked(t._id)}>
            <CatIcon cat={t.category} />
            <span className="cell"><b>{t.name}</b><small>{t.description}</small></span>
            <span className="muted opt">{CATEGORY_LABELS[t.category]}</span>
            <span className="who opt"><Avatar name={t.ownerName} /><span className="cell"><b>{t.ownerName}</b>{t.ownerTrusted && <small className="trusted"><Icon name="shield" />Trusted Lender</small>}</span></span>
            <Status kind={kind}>{label}</Status>
          </AdminRow>
        );
      })}
    </AdminTable>
    <Confirm ask={ask} onClose={() => setAsk(null)} />
  </>;
}
