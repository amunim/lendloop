import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useDemo, type DemoData } from "@/components/demo";

export type DashboardData = Pick<DemoData, "me" | "incoming" | "mine" | "listings"> & { recent: DemoData["recent"] | undefined };

/** Everything the dashboard reads, or undefined while it loads. On /demo it is the snapshot, never Convex. */
export function useDashboardData(): DashboardData | undefined {
  const demo = useDemo();
  const skip = demo ? "skip" : undefined;
  const me = useQuery(api.users.me, skip ?? {});
  const incoming = useQuery(api.loans.incoming, skip ?? {});
  const mine = useQuery(api.loans.myRequests, skip ?? {});
  const listings = useQuery(api.tools.myListings, skip ?? {});
  const recent = useQuery(api.automation.recent, !demo && me?.role === "admin" ? {} : "skip");

  if (demo) return demo;
  if (!me || !incoming || !mine || !listings) return undefined;
  return { me, incoming, mine, listings, recent };
}
