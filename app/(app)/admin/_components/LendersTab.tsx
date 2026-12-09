import { useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import Loading from "@/app/(app)/loading";
import { Avatar, CatIcon, DrawerHead, useServerPage } from "@/components/ui";
import { CATEGORY_LABELS, plural } from "@/lib/format";
import { useRun } from "../_lib/useRun";
import { AdminRow, AdminTable, Count } from "./AdminTable";
import { TrustCard, TrustChip } from "./Trust";

const COLS = "24px minmax(0, 1.6fr) minmax(0, 1fr) 130px 16px";

/** Everyone with a tool on a shelf, and the Trusted Lender badge. */
export function LendersTab({ tabs }: { tabs: ReactNode }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const { data, pager } = useServerPage(api.users.lenders, { q: q.trim() || undefined }, 12);
  const { error, run } = useRun();
  if (!data) return <Loading />;

  const lender = data.page.find((l) => l._id === picked);
  const close = () => setPicked(null);
  const drawer = lender && <>
    <DrawerHead icon={<Avatar name={lender.name} lg />} title={lender.name} sub={plural(lender.listings, "listing")}
      side={<TrustChip trusted={lender.trustedLender} />} onClose={close} />
    <div className="drawer__main">
      <TrustCard userId={lender._id} name={lender.name} trusted={lender.trustedLender} run={run} />
      {error && <p className="error">{error}</p>}
      <section><h3>On the shelf</h3>
        <ul className="rows">{lender.tools.map((t) => (
          <li key={t._id}><div className="row static"><CatIcon cat={t.category} /><span className="cell"><b>{t.name}</b><small>{CATEGORY_LABELS[t.category]}</small></span></div></li>
        ))}</ul>
      </section>
    </div>
  </>;

  return (
    <AdminTable cols={COLS} title="Lenders" note={<>Neighbours with a tool on a shelf. <Count total={data.total} searching={!!q} /></>} tabs={tabs}
      columns={["", "Lender", "Listings", "Trust", ""]} empty="Nobody has listed a tool yet." isEmpty={!q && data.page.length === 0}
      q={q} setQ={setQ} placeholder="Name or tool…" pager={pager} error={error} drawer={drawer} drawerLabel={lender?.name ?? "Lender"} onClose={close}>
      {data.page.map((l) => (
        <AdminRow key={l._id} onOpen={() => setPicked(l._id)}>
          <Avatar name={l.name} />
          <span className="cell"><b>{l.name}</b><small>{l.tools.map((t) => t.name).join(", ")}</small></span>
          <span className="muted opt">{plural(l.listings, "listing")}</span>
          <TrustChip trusted={l.trustedLender} />
        </AdminRow>
      ))}
    </AdminTable>
  );
}
