import { CatIcon, Status } from "@/components/ui";
import { shortDate } from "@/lib/dates";
import { avail } from "@/lib/loans";
import { CATEGORY_LABELS } from "@/lib/format";
import type { DashboardData } from "../_lib/useDashboardData";
import { ROWS, type Summary } from "../_lib/summary";
import { Panel, PanelEmpty } from "./Panel";

/** My tools and where each one is: on the shelf, booked, or with whom until when. */
export function ShelfPanel({ listings, lentOut, today }: { listings: DashboardData["listings"]; lentOut: Summary["lentOut"]; today: string }) {
  return (
    <Panel title="Your shelf" href="/my-listings" count={listings.length}>
      {listings.length === 0 ? (
        <PanelEmpty icon="plus" text="Your shelf is empty. One listed tool is enough to start lending." cta={{ href: "/my-listings", label: "List a tool" }} />
      ) : (
        <ul className="rows">
          {listings.slice(0, ROWS).map((t) => {
            const loan = lentOut.find((l) => l.toolId === t._id);
            const [label, kind] = loan && loan.endDate < today ? ["Overdue", "bad"] : avail(t);
            return (
              <li key={t._id} className="ask">
                <CatIcon cat={t.category} />
                <span className="ask__text">
                  <b>{t.name}</b>
                  <span>{loan ? `With ${loan.borrowerName} until ${shortDate(loan.endDate)}` : `${CATEGORY_LABELS[t.category]} · ${t.condition}`}</span>
                </span>
                <Status kind={kind}>{label}</Status>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
