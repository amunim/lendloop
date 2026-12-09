"use client";

import { createContext, useContext, useMemo } from "react";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import snapshot from "@/lib/demo-snapshot.json";

// The public demo: the real dashboard and sidebar, fed this snapshot instead of Convex.
export type DemoData = {
  me: NonNullable<FunctionReturnType<typeof api.users.me>>;
  incoming: FunctionReturnType<typeof api.loans.incoming>;
  mine: FunctionReturnType<typeof api.loans.myRequests>;
  listings: FunctionReturnType<typeof api.tools.myListings>;
  recent: FunctionReturnType<typeof api.automation.recent>;
  feed: FunctionReturnType<typeof api.automation.feed>;
};

const DemoContext = createContext<DemoData | null>(null);
export const useDemo = () => useContext(DemoContext);

const DAY = 864e5;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_KEYS = new Set(["at", "requestedAt", "returnedAt", "_creationTime", "seenAt"]);

// Moves the snapshot to today: dates by whole days, timestamps by the time since capture, so
// "2 days late" and "14m ago" read the same on any visit.
function shift(value: unknown, days: number, ms: number, key = ""): unknown {
  if (typeof value === "string" && DATE.test(value)) return new Date(Date.parse(value + "T00:00:00Z") + days * DAY).toISOString().slice(0, 10);
  if (typeof value === "number" && TIME_KEYS.has(key)) return value + ms;
  if (Array.isArray(value)) return value.map((v) => shift(v, days, ms));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shift(v, days, ms, k)]));
  return value;
}

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const data = useMemo(() => {
    const { capturedDay, capturedAt, ...rest } = snapshot;
    const today = new Date().toISOString().slice(0, 10);
    const days = Math.round((Date.parse(today) - Date.parse(capturedDay)) / DAY);
    return shift(rest, days, Date.now() - capturedAt) as DemoData;
  }, []);
  return <DemoContext.Provider value={data}>{children}</DemoContext.Provider>;
}
