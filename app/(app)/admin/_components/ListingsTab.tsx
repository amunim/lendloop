import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import Loading from "@/app/(app)/loading";
import { Avatar, CatIcon, Cell, Confirm, Count, Drawer, Facts, Icon, PageHead, PageIcon, Person, SearchBar, TablePage, TableRow, ToolStatus, TrustChip, useServerPage, type Ask } from "@/components/ui";
import { ToolDrawerHead } from "@/components/ToolDrawerHead";
import { CATEGORY_LABELS } from "@/lib/format";
import { useRun } from "../_lib/useRun";
import { TrustCard } from "./Trust";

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
  const askRemove = (t: NonNullable<typeof tool>) => setAsk({
    title: `Remove ${t.name}?`, body: `It leaves every shelf and ${t.ownerName}'s open requests and loans for it are cancelled.`,
    action: "Remove listing", run: () => run(async () => { await remove({ toolId: t._id }); close(); }),
  });

  return (
    <TablePage cols={COLS} error={tool ? "" : error}
      head={<PageHead icon={<PageIcon name="shield" />} title="Listings" note="Every tool on every shelf." count={<Count total={data.total} filtered={!!q} />}>{tabs}</PageHead>}
      empty={!q && data.page.length === 0 && "No tools listed yet."}
      search={<SearchBar q={q} onQ={setQ} placeholder="Tool, lender or shelf…" onClear={q ? () => setQ("") : undefined} />}
      columns={["", "Tool", "Shelf", "Lender", "Status", ""]}
      rows={data.page.map((t) => (
        <TableRow key={t._id} onOpen={() => setPicked(t._id)}>
          <CatIcon cat={t.category} />
          <Cell title={t.name} sub={t.description} />
          <span className="muted opt">{CATEGORY_LABELS[t.category]}</span>
          <Person className="who opt" name={t.ownerName} trusted={t.ownerTrusted} />
          <ToolStatus tool={t} />
        </TableRow>
      ))}
      pager={pager}>
      <Drawer open={!!tool} onClose={close} label={tool?.name ?? "Listing"}>
        {tool && <>
          <ToolDrawerHead tool={tool} onClose={close} />
          <div className="drawer__main">
            <Facts items={[
              ["Lender", <><Avatar name={tool.ownerName} />{tool.ownerName}</>],
              ["Trust", <TrustChip key="t" trusted={tool.ownerTrusted} />],
              ["Shelf", <><CatIcon cat={tool.category} />{CATEGORY_LABELS[tool.category]}</>],
              ["Condition", tool.condition],
            ]} />
            {tool.description && <p className="desc">{tool.description}</p>}
            {error && <p className="error">{error}</p>}
            <section className="admin-act danger-zone">
              <div>
                <h3>Remove this listing</h3>
                <p className="muted">It leaves every shelf, and any open request or loan for it is cancelled and the borrower told.{" "}
                  {tool.mine ? <>It&apos;s yours: <Link className="link" href="/my-listings">edit it in My listings</Link>.</> : <>Only {tool.ownerName} can edit it.</>}</p>
              </div>
              <button className="primary danger" onClick={() => askRemove(tool)}><Icon name="trash" />Remove listing</button>
            </section>
            <TrustCard userId={tool.ownerId} name={tool.ownerName} trusted={tool.ownerTrusted} run={run} />
          </div>
        </>}
      </Drawer>
      <Confirm ask={ask} onClose={() => setAsk(null)} />
    </TablePage>
  );
}
