import { useState } from "react";
import { useMutation } from "convex/react";
import { useRouter } from "next/navigation";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Avatar } from "@/components/ui";
import { useDemo } from "@/components/demo";
import { dayRange, stamp } from "@/lib/dates";
import { errorMessage } from "@/lib/format";
import { ROWS, type Summary } from "../_lib/summary";
import { Panel, PanelEmpty } from "./Panel";

/** Requests for my tools, answered in place. */
export function WaitingPanel({ waiting, hasListings }: { waiting: Summary["waiting"]; hasListings: boolean }) {
  const demo = useDemo();
  const router = useRouter();
  const decide = useMutation(api.loans.decide);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const answer = (loanId: string, decision: "approve" | "decline") => async () => {
    if (demo) return router.push(`/incoming?loan=${loanId}`); // answering needs a sign-in
    setError(""); setBusy(true);
    try { await decide({ loanId: loanId as Id<"loans">, decision }); }
    catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  };

  return (
    <Panel id="waiting" title="Needs your answer" href="/incoming" count={waiting.length}>
      {error && <p className="error">{error}</p>}
      {waiting.length === 0 ? (
        hasListings
          ? <PanelEmpty icon="check" text="Nothing waiting. New requests for your tools land here." />
          : <PanelEmpty icon="check" text="Requests arrive once you list a tool." cta={{ href: "/my-listings", label: "List your first tool" }} />
      ) : (
        <ul className="rows">
          {waiting.slice(0, ROWS).map((l) => (
            <li key={l._id} className="ask">
              <Avatar name={l.borrowerName} />
              <span className="ask__text"><b>{l.borrowerName}</b><span>{l.toolName} · {dayRange(l.startDate, l.endDate)} · asked {stamp(l.requestedAt)}</span></span>
              <span className="acts">
                <button className="primary sm" disabled={busy} onClick={answer(l._id, "approve")}>Approve</button>
                <button className="sm" disabled={busy} onClick={answer(l._id, "decline")}>Decline</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
