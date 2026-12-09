import { useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import Loading from "@/app/(app)/loading";
import { Avatar, CatIcon, Cell, Count, Drawer, DrawerHead, PageHead, PageIcon, SearchBar, Section, TablePage, TableRow, TrustChip, useServerPage } from "@/components/ui";
import { CATEGORY_LABELS, plural } from "@/lib/format";
import { useRun } from "../_lib/useRun";
import { TrustCard } from "./Trust";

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

  return (
    <TablePage cols={COLS} error={lender ? "" : error}
      head={<PageHead icon={<PageIcon name="shield" />} title="Lenders" note="Neighbours with a tool on a shelf." count={<Count total={data.total} filtered={!!q} />}>{tabs}</PageHead>}
      empty={!q && data.page.length === 0 && "Nobody has listed a tool yet."}
      search={<SearchBar q={q} onQ={setQ} placeholder="Name or tool…" onClear={q ? () => setQ("") : undefined} />}
      columns={["", "Lender", "Listings", "Trust", ""]}
      rows={data.page.map((l) => (
        <TableRow key={l._id} onOpen={() => setPicked(l._id)}>
          <Avatar name={l.name} />
          <Cell title={l.name} sub={l.tools.map((t) => t.name).join(", ")} />
          <span className="muted opt">{plural(l.listings, "listing")}</span>
          <TrustChip trusted={l.trustedLender} />
        </TableRow>
      ))}
      pager={pager}>
      <Drawer open={!!lender} onClose={close} label={lender?.name ?? "Lender"}>
        {lender && <>
          <DrawerHead icon={<Avatar name={lender.name} lg />} title={lender.name} sub={plural(lender.listings, "listing")}
            side={<TrustChip trusted={lender.trustedLender} />} onClose={close} />
          <div className="drawer__main">
            <TrustCard userId={lender._id} name={lender.name} trusted={lender.trustedLender} run={run} />
            {error && <p className="error">{error}</p>}
            <Section title="On the shelf">
              <ul className="rows">{lender.tools.map((t) => (
                <li key={t._id}><div className="row static"><CatIcon cat={t.category} /><Cell title={t.name} sub={CATEGORY_LABELS[t.category]} /></div></li>
              ))}</ul>
            </Section>
          </div>
        </>}
      </Drawer>
    </TablePage>
  );
}
