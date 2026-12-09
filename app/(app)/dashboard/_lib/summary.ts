import { todayUtc } from "@/convex/lib/dates";
import { dayRange, shortDate } from "@/lib/dates";
import type { DashboardData } from "./useDashboardData";

/** Each card shows at most this many rows and scrolls inside; "View all" opens the full page. */
export const ROWS = 10;

type Loan = DashboardData["incoming"][number] | DashboardData["mine"][number];
export type Summary = ReturnType<typeof summarize>;

/** The dashboard's numbers, worked out once from the three lists. */
export function summarize({ incoming, mine, listings }: DashboardData, today = todayUtc()) {
  const byEndDate = <T extends Loan>(loans: T[]) => [...loans].sort((a, b) => a.endDate.localeCompare(b.endDate));
  const lentOut = incoming.filter((l) => l.status === "approved");
  const borrowing = byEndDate(mine.filter((l) => l.status === "approved"));
  return {
    today,
    waiting: incoming.filter((l) => l.status === "requested"),
    lentOut,
    lateBack: lentOut.filter((l) => l.endDate < today),
    borrowing,
    lateMine: borrowing.filter((l) => l.endDate < today),
    asked: mine.filter((l) => l.status === "requested"),
    onShelf: listings.filter((t) => t.availability === "available").length,
    /** Both directions, soonest first: what I lent (to come back to me) and what I borrowed (to take back). */
    comingBack: [...lentOut.map((loan) => ({ loan, mine: false })), ...borrowing.map((loan) => ({ loan, mine: true }))]
      .sort((a, b) => a.loan.endDate.localeCompare(b.loan.endDate)),
    activity: [...incoming, ...mine]
      .flatMap((l) => l.activity.map((a) => ({ ...a, tool: l.toolName })))
      .sort((a, b) => b.at - a.at)
      .slice(0, ROWS),
  };
}

export type NextStep = { title: string; text: string; href: string; cta: string };

/** The one thing to do next, most urgent first: a tool that isn't back beats a request that can wait. */
export function nextStep(s: Summary, listingCount: number): NextStep {
  const [lateMine] = s.lateMine, [lateBack] = s.lateBack, [waiting] = s.waiting;
  if (lateMine) return {
    title: `Return the ${lateMine.toolName.toLowerCase()}`,
    text: `${lateMine.ownerName} expected it back ${shortDate(lateMine.endDate)}. A reminder goes out each morning until it is home.`,
    href: "/my-requests", cta: "Open My requests",
  };
  if (lateBack) return {
    title: `The ${lateBack.toolName.toLowerCase()} is late back`,
    text: `${lateBack.borrowerName} had it until ${shortDate(lateBack.endDate)}. They get a reminder every morning; mark it returned when it is home.`,
    href: "/incoming", cta: "Open Incoming requests",
  };
  if (waiting) return {
    title: `${s.waiting.length} ${s.waiting.length === 1 ? "neighbour is" : "neighbours are"} waiting for you`,
    text: `${waiting.borrowerName} asked for the ${waiting.toolName.toLowerCase()}, ${dayRange(waiting.startDate, waiting.endDate)}. Answer below and they hear back at once.`,
    href: "#waiting", cta: "Review requests",
  };
  if (listingCount === 0) return {
    title: "List your first tool",
    text: "Put one thing on the shared shelf: a drill, a ladder, a tent. Neighbours ask, you approve, LendLoop tells them.",
    href: "/my-listings", cta: "List a tool",
  };
  return {
    title: "You're all caught up",
    text: `${s.onShelf} of your ${listingCount} ${listingCount === 1 ? "tool is" : "tools are"} on the shelf. Need something for the weekend?`,
    href: "/tools", cta: "Browse shelves",
  };
}

/** The Get started checklist, each step ticked from real data. */
export function onboardingSteps({ incoming, mine, listings }: DashboardData) {
  return [
    { done: listings.length > 0, label: "List a tool you own", href: "/my-listings" },
    { done: mine.length > 0, label: "Ask to borrow something", href: "/tools" },
    { done: incoming.some((l) => l.status !== "requested"), label: "Answer a neighbour's request", href: "/incoming" },
  ];
}
