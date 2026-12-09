"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import LoanBoard from "@/components/LoanBoard";
import Link from "next/link";
import { EmptyState, Icon, PageIcon } from "@/components/ui";
import { errorMessage } from "@/lib/format";

export default function IncomingPage() {
  return <Suspense><Incoming /></Suspense>;
}

function Incoming() {
  const initial = useSearchParams().get("loan"); // ?loan=… from a calendar bar
  const decide = useMutation(api.loans.decide);
  const markReturned = useMutation(api.loans.markReturned);
  const [error, setError] = useState("");
  const wrap = (fn: () => Promise<unknown>) => async () => {
    setError("");
    try { await fn(); } catch (e) { setError(errorMessage(e)); }
  };
  return (
    <LoanBoard icon={<PageIcon name="inbox" />} title="Incoming requests" note="Neighbors asking to borrow your tools." side="owner" error={error} initial={initial}
      empty={
        <EmptyState icon="inbox" title="No requests yet"
          text="When a neighbour asks to borrow one of your tools, the request lands here for you to approve or decline."
          steps={[["list", "You list a tool"], ["people", "A neighbour asks for dates"], ["send", "You answer, they hear back"]]}>
          <Link className="btn primary" href="/my-listings"><Icon name="plus" />List a tool</Link>
          <Link className="btn" href="/tools">Browse shelves</Link>
        </EmptyState>
      }
      actions={(l, note) =>
        l.status === "requested" ? <>
          <button className="primary" onClick={wrap(() => decide({ loanId: l._id as Id<"loans">, decision: "approve", note }))}>Approve</button>
          <button onClick={wrap(() => decide({ loanId: l._id as Id<"loans">, decision: "decline", note }))}>Decline</button>
        </>
        : l.status === "approved" ? <button onClick={wrap(() => markReturned({ loanId: l._id as Id<"loans">, note }))}>Mark returned</button>
        : null /* a closed loan takes no note */} />
  );
}
