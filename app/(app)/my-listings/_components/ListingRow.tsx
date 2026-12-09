import { CatIcon, Cell, Person, TableRow, ToolStatus } from "@/components/ui";
import { dayRange, shortDate } from "@/lib/dates";
import { CATEGORY_LABELS, plural } from "@/lib/format";
import { daysLate, type Listing } from "../_lib/listing";

/** Who has the tool now, or who asked for it, or nobody. */
function WithWhom({ t, today }: { t: Listing; today: string }) {
  const loan = t.now;
  if (!loan) return <span className="muted">Nobody</span>;
  const late = daysLate(t, today);
  const when = late ? `${plural(late, "day")} late · due ${shortDate(loan.endDate)}`
    : loan.status === "approved" ? `until ${shortDate(loan.endDate)}`
    : `asked for ${dayRange(loan.startDate, loan.endDate)}`;
  return <Person name={loan.borrowerName} sub={<span className={late ? "late" : ""}>{when}</span>} />;
}

export function ListingRow({ t, today, onOpen }: { t: Listing; today: string; onOpen: () => void }) {
  return (
    <TableRow onOpen={onOpen}>
      <CatIcon cat={t.category} />
      <Cell title={t.name} sub={t.description} />
      <span className="muted opt">{CATEGORY_LABELS[t.category]}</span>
      <span className="muted opt">{t.condition}</span>
      <ToolStatus tool={t} overdue={daysLate(t, today) > 0} />
      <span className="opt"><WithWhom t={t} today={today} /></span>
    </TableRow>
  );
}
