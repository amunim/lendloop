import { Avatar, CatIcon, Icon, Status } from "@/components/ui";
import { dayRange, shortDate } from "@/lib/dates";
import { CATEGORY_LABELS, plural } from "@/lib/format";
import { daysLate, listingStatus, type Listing } from "../_lib/listing";

/** Who has the tool now, or who asked for it, or nobody. */
function WithWhom({ t, today }: { t: Listing; today: string }) {
  const loan = t.now;
  if (!loan) return <span className="muted">Nobody</span>;
  const late = daysLate(t, today);
  const when = late ? `${plural(late, "day")} late · due ${shortDate(loan.endDate)}`
    : loan.status === "approved" ? `until ${shortDate(loan.endDate)}`
    : `asked for ${dayRange(loan.startDate, loan.endDate)}`;
  return (
    <span className="who"><Avatar name={loan.borrowerName} />
      <span className="cell"><b>{loan.borrowerName}</b><small className={late ? "late" : ""}>{when}</small></span>
    </span>
  );
}

export function ListingRow({ t, today, onOpen }: { t: Listing; today: string; onOpen: () => void }) {
  const [label, kind] = listingStatus(t, today);
  return (
    <li>
      <button type="button" className="row" onClick={onOpen} aria-haspopup="dialog">
        <CatIcon cat={t.category} />
        <span className="cell"><b>{t.name}</b><small>{t.description}</small></span>
        <span className="muted opt">{CATEGORY_LABELS[t.category]}</span>
        <span className="muted opt">{t.condition}</span>
        <Status kind={kind}>{label}</Status>
        <span className="opt"><WithWhom t={t} today={today} /></span>
        <span className="go opt"><Icon name="chevron" /></span>
      </button>
    </li>
  );
}
