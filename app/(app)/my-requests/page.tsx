"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import LoanBoard from "@/components/LoanBoard";
import Link from "next/link";
import { EmptyState, Icon, PageIcon } from "@/components/ui";
import { errorMessage } from "@/lib/format";

export default function MyRequests() {
  const cancel = useMutation(api.loans.cancel);
  const [error, setError] = useState("");
  const run = async (id: string, note: string) => {
    setError("");
    try { await cancel({ loanId: id as Id<"loans">, note }); } catch (e) { setError(errorMessage(e)); }
  };
  return (
    <LoanBoard icon={<PageIcon name="clock" />} title="My requests" note="Tools you've asked to borrow." side="borrower" error={error}
      empty={
        <EmptyState icon="clock" title="Nothing borrowed yet"
          text="Tools you ask for show here, with their dates and where each request stands."
          steps={[["search", "Find a tool on the shelves"], ["clock", "Pick your dates and ask"], ["check", "Collect it once approved"]]}>
          <Link className="btn primary" href="/tools"><Icon name="search" />Browse shelves</Link>
        </EmptyState>
      }
      actions={(l, note) => l.status === "requested" && <button onClick={() => run(l._id, note)}>Cancel request</button>} />
  );
}
