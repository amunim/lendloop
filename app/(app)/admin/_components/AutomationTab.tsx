import { useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import Loading from "@/app/(app)/loading";
import { DrawerHead, Icon, Status, When, useServerPage } from "@/components/ui";
import { age, stamp } from "@/lib/dates";
import { AdminRow, AdminTable, Count } from "./AdminTable";

const COLS = "32px minmax(0, 1fr) minmax(0, 2.4fr) 70px 80px 16px";
const KIND: Record<string, string> = { delivery_failed: "Delivery failed", workflow_error: "Workflow error" };
const HELP: Record<string, string> = {
  delivery_failed: "LendLoop tried five times over about a minute, then gave up. Check that n8n is running and the tunnel URL is current.",
  workflow_error: "An n8n workflow stopped with an error. Open its execution in n8n to see which node failed.",
};

/** Messages n8n couldn't deliver and workflows that failed, newest first. */
export function AutomationTab({ tabs }: { tabs: ReactNode }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const { data, pager } = useServerPage(api.automation.problems, { q: q.trim() || undefined }, 12);
  if (!data) return <Loading />;

  const problem = data.page.find((p) => p.id === picked);
  const close = () => setPicked(null);
  const drawer = problem && <>
    <DrawerHead icon={<span className="cat lg" data-page="trash"><Icon name="alert" /></span>} title={KIND[problem.kind] ?? problem.kind}
      sub={`${stamp(problem.at)} · ${age(problem.at)} ago`} side={<Status kind="bad">Failed</Status>} onClose={close} />
    <div className="drawer__main">
      <section><h3>What happened</h3><p className="desc">{problem.detail}</p></section>
      <p className="muted">{HELP[problem.kind] ?? HELP.workflow_error}</p>
    </div>
  </>;

  return (
    <AdminTable cols={COLS} title="Automation" note={<>Messages n8n couldn&apos;t deliver, newest first. <Count total={data.total} searching={!!q} /></>} tabs={tabs}
      columns={["", "Problem", "Detail", "When", "Status", ""]} empty="Nothing has failed. Every message reached n8n." isEmpty={!q && data.page.length === 0}
      q={q} setQ={setQ} placeholder="Workflow or error…" pager={pager} error="" drawer={drawer} drawerLabel={problem ? KIND[problem.kind] ?? problem.kind : "Problem"} onClose={close}>
      {data.page.map((p) => (
        <AdminRow key={p.id} onOpen={() => setPicked(p.id)}>
          <span className="cat" data-page="trash" aria-hidden="true"><Icon name="alert" /></span>
          <span className="cell"><b>{KIND[p.kind] ?? p.kind}</b></span>
          <span className="muted opt">{p.detail}</span>
          <span className="muted opt"><When at={p.at} /></span>
          <Status kind="bad">Failed</Status>
        </AdminRow>
      ))}
    </AdminTable>
  );
}
