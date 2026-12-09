"use client";

import type { ReactNode } from "react";
import { avail, loanState } from "@/lib/loans";

/** A coloured chip. `kind` picks the colour: accent, hl, bad, you, done, plain. */
export const Status = ({ children, kind = "" }: { children: ReactNode; kind?: string }) => (
  <span className={`st ${kind}`}>{children}</span>
);

/** A loan's state in the one wording every page uses: Requested, Approved, Due today, Overdue… */
export function LoanStatus({ loan }: { loan: Parameters<typeof loanState>[0] }) {
  const [label, kind] = loanState(loan);
  return <Status kind={kind}>{label}</Status>;
}

/** What a listing is doing now: on the shelf, booked with dates, out until, overdue. `overdue` forces the last. */
export function ToolStatus({ tool, overdue }: { tool: Parameters<typeof avail>[0]; overdue?: boolean }) {
  const [label, kind] = overdue ? ["Overdue", "bad"] : avail(tool);
  return <Status kind={kind}>{label}</Status>;
}

export const TrustChip = ({ trusted }: { trusted: boolean }) =>
  trusted ? <Status kind="accent">Trusted Lender</Status> : <Status kind="plain">Neighbour</Status>;
