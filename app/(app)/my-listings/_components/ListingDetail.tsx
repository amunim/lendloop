import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { ToolCalendar, ToolWeeks } from "@/components/charts";
import { CatIcon, Facts, Icon, Section, ToolStatus } from "@/components/ui";
import { ToolDrawerHead } from "@/components/ToolDrawerHead";
import { when } from "@/lib/dates";
import { CATEGORY_LABELS } from "@/lib/format";
import { daysLate, type Listing } from "../_lib/listing";
import { Journey } from "./Journey";

/** The drawer for one of my listings: facts, calendar, last 12 weeks, journey, and Edit / Delete. */
export function ListingDetail({ tool, today, error, onClose, onEdit, onDelete }: {
  tool: Listing; today: string; error: string; onClose: () => void; onEdit: () => void; onDelete: () => void;
}) {
  const loans = useQuery(api.loans.forTool, { toolId: tool._id }) ?? [];
  const timesLent = loans.filter((l) => l.status === "approved" || l.status === "returned").length;
  return <>
    <ToolDrawerHead tool={tool} side={<ToolStatus tool={tool} overdue={daysLate(tool, today) > 0} />} onClose={onClose} />
    <div className="drawer__main">
      <Facts items={[
        ["Shelf", <><CatIcon cat={tool.category} />{CATEGORY_LABELS[tool.category]}</>],
        ["Condition", tool.condition],
        ["Listed", when(tool._creationTime)],
        ["Times lent", timesLent],
      ]} />
      {tool.description && <p className="desc">{tool.description}</p>}
      <Section title="Calendar"><ToolCalendar loans={loans} /></Section>
      <Section title="Last 12 weeks"><ToolWeeks loans={loans} /></Section>
      <Section title="Journey"><Journey loans={loans} listedAt={tool._creationTime} /></Section>
      {error && <p className="error">{error}</p>}
    </div>
    <footer className="drawer__foot">
      <button onClick={onEdit}><Icon name="edit" />Edit details</button>
      <span className="spacer" />
      <button className="danger" onClick={onDelete}><Icon name="trash" />Delete listing</button>
    </footer>
  </>;
}
