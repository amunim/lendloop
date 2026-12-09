import { ActivityList, Avatar, LoanStatus, Timeline, type IconName, type TimelineItem, type TimelineTone } from "@/components/ui";
import { dayRange, when } from "@/lib/dates";
import type { LoanView } from "@/lib/loans";

// For each loan status: what the borrower did, and the dot's colour and icon.
const STEP: Record<string, { verb: string; tone: TimelineTone; icon: IconName }> = {
  requested: { verb: "asked to borrow it", tone: "hl", icon: "inbox" },
  approved: { verb: "has it", tone: "on", icon: "out" },
  returned: { verb: "brought it back", tone: "", icon: "check" },
  declined: { verb: "was declined", tone: "bad", icon: "x" },
  cancelled: { verb: "cancelled the request", tone: "", icon: "x" },
};

/** Each loan of the tool, newest first, with what LendLoop sent about it; the listing itself at the bottom. */
export function Journey({ loans, listedAt }: { loans: LoanView[]; listedAt: number }) {
  const items: TimelineItem[] = loans.map((l) => {
    const step = STEP[l.status] ?? { verb: l.status, tone: "", icon: "send" };
    return {
      key: l._id, tone: step.tone, icon: step.icon,
      title: <><Avatar name={l.borrowerName} /><b>{l.borrowerName}</b><span>{step.verb}</span><LoanStatus loan={l} /></>,
      meta: <>{dayRange(l.startDate, l.endDate)} · asked {when(l.requestedAt)}{l.returnedAt ? ` · back ${when(l.returnedAt)}` : ""}</>,
      extra: l.activity.length > 0 && <ActivityList compact items={l.activity} />,
    };
  });
  items.push({ key: "listed", tone: "on", icon: "plus", title: <b>Listed on the shelf</b>, meta: when(listedAt) });
  return <Timeline items={items} label="Journey" />;
}
