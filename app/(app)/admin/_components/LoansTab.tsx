import type { ReactNode } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import LoanBoard from "@/components/LoanBoard";
import { PageIcon } from "@/components/ui";
import type { LoanView } from "@/lib/loans";
import { useRun } from "../_lib/useRun";

type Override = "approve" | "decline" | "return" | "cancel";

/** Every loan, with the admin override: the owner's and borrower's moves, recorded as an admin's. */
export function LoansTab({ tabs }: { tabs: ReactNode }) {
  const override = useMutation(api.loans.override);
  const { error, run } = useRun();

  function actions(l: LoanView, note: string) {
    const act = (action: Override) => () => run(() => override({ loanId: l._id as Id<"loans">, action, note }));
    if (l.status === "requested") return <>
      <button className="primary" onClick={act("approve")}>Approve</button>
      <button onClick={act("decline")}>Decline</button>
      <button className="danger" onClick={act("cancel")}>Cancel request</button>
    </>;
    if (l.status === "approved") return <>
      <button className="primary" onClick={act("return")}>Mark returned</button>
      <button className="danger" onClick={act("cancel")}>Cancel loan</button>
    </>;
    return null;
  }

  return <LoanBoard icon={<PageIcon name="shield" />} title="Every loan" note="All requests on the street, newest first." side="admin"
    empty="No loans yet." tabs={tabs} error={error} actions={actions} />;
}
