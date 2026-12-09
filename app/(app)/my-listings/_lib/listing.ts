import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { daysBetween } from "@/convex/lib/dates";
import { avail } from "@/lib/loans";

export type Listing = NonNullable<FunctionReturnType<typeof api.tools.mine>>["page"][number];
export type ListingState = "available" | "reserved" | "on_loan" | "overdue";

export const STATE_OPTIONS: { value: ListingState | ""; label: string }[] = [
  { value: "", label: "Any status" }, { value: "available", label: "On the shelf" }, { value: "reserved", label: "Booked" },
  { value: "on_loan", label: "Out" }, { value: "overdue", label: "Overdue" },
];

/** Days the listing's current loan is past its end date; 0 when on time or not out. */
export function daysLate(t: Listing, today: string) {
  const loan = t.now;
  return loan?.status === "approved" && loan.endDate < today ? daysBetween(loan.endDate, today) : 0;
}

/** The status chip's [label, kind]: overdue wins over the stored availability. */
export const listingStatus = (t: Listing, today: string): [string, string] => (daysLate(t, today) ? ["Overdue", "bad"] : avail(t));
