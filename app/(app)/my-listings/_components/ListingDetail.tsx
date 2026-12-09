import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { ToolCalendar, ToolWeeks } from "@/components/charts";
import { CatIcon, DrawerHead, Icon, Status } from "@/components/ui";
import { when } from "@/lib/dates";
import { CATEGORY_LABELS } from "@/lib/format";
import { listingStatus, type Listing } from "../_lib/listing";
import { Journey } from "./Journey";

/** The drawer for one of my listings: facts, calendar, last 12 weeks, journey, and Edit / Delete. */
export function ListingDetail({ tool, today, error, onClose, onEdit, onDelete }: {
  tool: Listing; today: string; error: string; onClose: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const loans = useQuery(api.loans.forTool, { toolId: tool._id }) ?? [];
  const [label, kind] = listingStatus(tool, today);
  const timesLent = loans.filter((l) => l.status === "approved" || l.status === "returned").length;
  return <>
    <DrawerHead icon={<CatIcon cat={tool.category} lg />} title={tool.name} sub={`${CATEGORY_LABELS[tool.category]} · ${tool.condition}`}
      side={<Status kind={kind}>{label}</Status>} onClose={onClose} />
    <div className="drawer__main">
      <dl className="facts">
        <div><dt>Shelf</dt><dd><CatIcon cat={tool.category} />{CATEGORY_LABELS[tool.category]}</dd></div>
        <div><dt>Condition</dt><dd>{tool.condition}</dd></div>
        <div><dt>Listed</dt><dd>{when(tool._creationTime)}</dd></div>
        <div><dt>Times lent</dt><dd>{timesLent}</dd></div>
      </dl>
      {tool.description && <p className="desc">{tool.description}</p>}
      <section><h3>Calendar</h3><ToolCalendar loans={loans} /></section>
      <section><h3>Last 12 weeks</h3><ToolWeeks loans={loans} /></section>
      <section><h3>Journey</h3><Journey loans={loans} listedAt={tool._creationTime} /></section>
      {error && <p className="error">{error}</p>}
    </div>
    <footer className="drawer__foot">
      <button onClick={onEdit}><Icon name="edit" />Edit details</button>
      <span className="spacer" />
      <button className="danger" onClick={onDelete}><Icon name="trash" />Delete listing</button>
    </footer>
  </>;
}
