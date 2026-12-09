import RequestForm from "@/components/RequestForm";
import { ToolDrawerHead } from "@/components/ToolDrawerHead";
import { Avatar, CatIcon, Facts, Icon, Section, Status } from "@/components/ui";
import type { Range } from "@/lib/loans";
import { CATEGORY_LABELS } from "@/lib/format";
import type { ShelfTool } from "./BrowseRow";

/** One tool on the shelf: its facts and, unless it is mine, the form to ask for it (with the dates already picked). */
export function ToolDetail({ tool, dates, sent, onSent, onClose }: { tool: ShelfTool; dates: Range | null; sent: boolean; onSent: () => void; onClose: () => void }) {
  return <>
    <ToolDrawerHead tool={tool} onClose={onClose} />
    <div className="drawer__main">
      <Facts items={[
        ["Lender", <><Avatar name={tool.ownerName} />{tool.mine ? "You" : tool.ownerName}</>],
        ["Trust", tool.ownerTrusted ? <Status kind="accent">Trusted Lender</Status> : "Neighbour"],
        ["Shelf", <><CatIcon cat={tool.category} />{CATEGORY_LABELS[tool.category]}</>],
        ["Condition", tool.condition],
      ]} />
      {tool.description && <p className="desc">{tool.description}</p>}
      {tool.mine ? <p className="muted">This is your listing. Manage it under My listings.</p>
        : sent ? <div className="check"><Icon name="check" />Request sent. Track it under My requests.</div>
        : <Section title="Ask to borrow it">
            <RequestForm dates={dates ?? undefined} toolId={tool._id} toolName={tool.name} lender={tool.ownerName} onDone={onSent} />
          </Section>}
    </div>
  </>;
}
