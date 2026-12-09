import { Avatar, Icon, Status, type IconName } from "@/components/ui";
import { dayRange, when } from "@/lib/dates";
import { loanState, type LoanView } from "@/lib/loans";

// For each loan status: what the borrower did, the dot's colour, its icon.
const STEP: Record<string, { verb: string; dot: string; icon: IconName }> = {
  requested: { verb: "asked to borrow it", dot: "hl", icon: "inbox" },
  approved: { verb: "has it", dot: "on", icon: "out" },
  returned: { verb: "brought it back", dot: "", icon: "check" },
  declined: { verb: "was declined", dot: "bad", icon: "x" },
  cancelled: { verb: "cancelled the request", dot: "", icon: "x" },
};

const messageText = (a: LoanView["activity"][number]) =>
  a.kind === "reminder" ? "Reminder" : a.status === "failed" ? "Message failed" : "Message sent";
const messageIcon = (a: LoanView["activity"][number]): IconName =>
  a.status === "failed" ? "alert" : a.kind === "reminder" ? "clock" : "send";

/** Each loan of the tool, newest first, with what LendLoop sent about it; the listing itself at the bottom. */
export function Journey({ loans, listedAt }: { loans: LoanView[]; listedAt: number }) {
  return (
    <ol className="journey">
      {loans.map((l) => {
        const step = STEP[l.status] ?? { verb: l.status, dot: "", icon: "send" };
        const [label, kind] = loanState(l);
        return (
          <li key={l._id}>
            <span className={`journey__dot ${step.dot}`}><Icon name={step.icon} /></span>
            <div className="journey__text">
              <div className="journey__line"><Avatar name={l.borrowerName} /><b>{l.borrowerName}</b><span>{step.verb}</span><Status kind={kind}>{label}</Status></div>
              <small>{dayRange(l.startDate, l.endDate)} · asked {when(l.requestedAt)}{l.returnedAt ? ` · back ${when(l.returnedAt)}` : ""}</small>
              {l.activity.length > 0 && (
                <ul className="journey__msgs">
                  {l.activity.map((a, i) => <li key={i}><Icon name={messageIcon(a)} />{messageText(a)} · {when(a.at)}</li>)}
                </ul>
              )}
            </div>
          </li>
        );
      })}
      <li>
        <span className="journey__dot on"><Icon name="plus" /></span>
        <div className="journey__text"><div className="journey__line"><b>Listed on the shelf</b></div><small>{when(listedAt)}</small></div>
      </li>
    </ol>
  );
}
