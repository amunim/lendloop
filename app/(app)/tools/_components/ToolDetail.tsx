import RequestForm from "@/components/RequestForm";
import { Avatar, CatIcon, DrawerHead, Icon, Status } from "@/components/ui";
import { avail, type Range } from "@/lib/loans";
import { CATEGORY_LABELS } from "@/lib/format";
import type { ShelfTool } from "./BrowseRow";

/** One tool on the shelf: its facts and, unless it is mine, the form to ask for it (with the dates already picked). */
export function ToolDetail({ tool, dates, sent, onSent, onClose }: { tool: ShelfTool; dates: Range | null; sent: boolean; onSent: () => void; onClose: () => void }) {
  const [label, kind] = avail(tool);
  return <>
    <DrawerHead icon={<CatIcon cat={tool.category} lg />} title={tool.name} sub={`${CATEGORY_LABELS[tool.category]} · ${tool.condition}`}
      side={<Status kind={kind}>{label}</Status>} onClose={onClose} />
    <div className="drawer__main">
      <dl className="facts">
        <div><dt>Lender</dt><dd><Avatar name={tool.ownerName} />{tool.mine ? "You" : tool.ownerName}</dd></div>
        <div><dt>Trust</dt><dd>{tool.ownerTrusted ? <Status kind="accent">Trusted Lender</Status> : "Neighbour"}</dd></div>
        <div><dt>Shelf</dt><dd><CatIcon cat={tool.category} />{CATEGORY_LABELS[tool.category]}</dd></div>
        <div><dt>Condition</dt><dd>{tool.condition}</dd></div>
      </dl>
      {tool.description && <p className="desc">{tool.description}</p>}
      {tool.mine ? <p className="muted">This is your listing. Manage it under My listings.</p>
        : sent ? <div className="check"><Icon name="check" />Request sent. Track it under My requests.</div>
        : <section><h3>Ask to borrow it</h3>
            <RequestForm dates={dates ?? undefined} toolId={tool._id} toolName={tool.name} lender={tool.ownerName} onDone={onSent} />
          </section>}
    </div>
  </>;
}
