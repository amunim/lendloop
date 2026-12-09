import { useState, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import Loading from "@/app/(app)/loading";
import { Cell, Count, Drawer, DrawerHead, Icon, PageHead, PageIcon, SearchBar, Section, Status, TablePage, TableRow, When, useServerPage } from "@/components/ui";
import { age, stamp } from "@/lib/dates";

const COLS = "32px minmax(0, 1fr) minmax(0, 2.4fr) 70px 80px 16px";
const KIND: Record<string, string> = { delivery_failed: "Delivery failed", workflow_error: "Workflow error" };
const HELP: Record<string, string> = {
  delivery_failed: "LendLoop tried five times over about a minute, then gave up. Check that n8n is running and the tunnel URL is current.",
  workflow_error: "An n8n workflow stopped with an error. Open its execution in n8n to see which node failed.",
};
const AlertIcon = ({ lg }: { lg?: boolean }) => <span className={`cat${lg ? " lg" : ""}`} data-page="trash" aria-hidden="true"><Icon name="alert" /></span>;

/** Messages n8n couldn't deliver and workflows that failed, newest first. */
export function AutomationTab({ tabs }: { tabs: ReactNode }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const { data, pager } = useServerPage(api.automation.problems, { q: q.trim() || undefined }, 12);
  if (!data) return <Loading />;

  const problem = data.page.find((p) => p.id === picked);
  const close = () => setPicked(null);
  const title = (kind: string) => KIND[kind] ?? kind;

  return (
    <TablePage cols={COLS}
      head={<PageHead icon={<PageIcon name="shield" />} title="Automation" note={<>Messages n8n couldn&apos;t deliver, newest first.</>} count={<Count total={data.total} filtered={!!q} />}>{tabs}</PageHead>}
      empty={!q && data.page.length === 0 && "Nothing has failed. Every message reached n8n."}
      search={<SearchBar q={q} onQ={setQ} placeholder="Workflow or error…" onClear={q ? () => setQ("") : undefined} />}
      columns={["", "Problem", "Detail", "When", "Status", ""]}
      rows={data.page.map((p) => (
        <TableRow key={p.id} onOpen={() => setPicked(p.id)}>
          <AlertIcon />
          <Cell title={title(p.kind)} />
          <span className="muted opt">{p.detail}</span>
          <span className="muted opt"><When at={p.at} /></span>
          <Status kind="bad">Failed</Status>
        </TableRow>
      ))}
      pager={pager}>
      <Drawer open={!!problem} onClose={close} label={problem ? title(problem.kind) : "Problem"}>
        {problem && <>
          <DrawerHead icon={<AlertIcon lg />} title={title(problem.kind)} sub={`${stamp(problem.at)} · ${age(problem.at)} ago`}
            side={<Status kind="bad">Failed</Status>} onClose={close} />
          <div className="drawer__main">
            <Section title="What happened"><p className="desc">{problem.detail}</p></Section>
            <p className="muted">{HELP[problem.kind] ?? HELP.workflow_error}</p>
          </div>
        </>}
      </Drawer>
    </TablePage>
  );
}
