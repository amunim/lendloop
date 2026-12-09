import Link from "next/link";
import { Status } from "@/components/ui";
import { dueText, parseDay } from "@/lib/dates";
import { loanState } from "@/lib/loans";
import { ROWS, type Summary } from "../_lib/summary";
import { Panel, PanelEmpty } from "./Panel";

/** Loans out either way, by return date, late ones first. */
export function ComingBackPanel({ comingBack, today }: { comingBack: Summary["comingBack"]; today: string }) {
  return (
    <Panel title="Coming back" href="/my-requests" count={comingBack.length}>
      {comingBack.length === 0 ? (
        <PanelEmpty icon="clock" text="No loans out either way. Approved loans show here with their return dates." cta={{ href: "/tools", label: "Browse shelves" }} />
      ) : (
        <ul className="due">
          {comingBack.slice(0, ROWS).map(({ loan, mine }) => {
            const [label, kind] = loanState(loan);
            const end = parseDay(loan.endDate);
            return (
              <li key={loan._id}>
                <Link href={mine ? "/my-requests" : "/incoming"}>
                  <span className={`cal__date${loan.endDate < today ? " late" : ""}`}>
                    <b>{end.getUTCDate()}</b><i>{end.toLocaleString("en", { month: "short", timeZone: "UTC" })}</i>
                  </span>
                  <span className="due__text">
                    <b>{loan.toolName}</b>
                    <span>{mine ? `Back to ${loan.ownerName}` : `With ${loan.borrowerName}`} · {dueText(loan.endDate)}</span>
                  </span>
                  <Status kind={kind}>{label}</Status>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
