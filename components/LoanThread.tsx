"use client";

import type { ReactNode } from "react";
import { shortDate } from "@/lib/dates";
import type { LoanView } from "@/lib/loans";
import { ActivityList, Icon, When } from "@/components/ui";

/** A note left with a step, quoted inside its message. */
const Note = ({ text }: { text?: string }) => (text ? <q className="msg__note">{text}</q> : null);

// The loan as a conversation: every step with when it happened and the note left with it. Notes are shared by both sides.
export function LoanThread({ loan, side, children }: { loan: LoanView; side: "owner" | "borrower" | "admin"; children?: ReactNode }) {
  const who = side === "borrower" ? "You" : loan.borrowerName;
  const owner = side === "owner" ? "You" : loan.ownerName;
  const tool = loan.toolName.toLowerCase();
  const steps = loan.steps ?? [{ status: "requested", at: loan.requestedAt }];
  const asked = steps.find((s) => s.status === "requested");
  // older loans recorded no step for their answer: show the current status undated
  const later = steps.filter((s) => s.status !== "requested");
  if (loan.status !== "requested" && !later.some((s) => s.status === loan.status)) later.push({ status: loan.status, at: 0 });
  const ADMIN_SAID: Record<string, string> = {
    approved: "An admin approved it. Both of you have been told.", declined: "An admin declined this request.",
    returned: `An admin marked the ${tool} returned.`, cancelled: "An admin cancelled it. Both of you have been told.",
  };
  const said: Record<string, [string, string]> = {
    approved: ["ok", `${owner} approved it. ${side === "borrower" ? "Collect it" : `${loan.borrowerName} has been told`}, and a reminder goes out each morning if it is late.`],
    declined: ["no", `${owner} declined this request.`],
    returned: ["ok", `Returned. The ${tool} is back on the shelf.`],
    cancelled: ["no", side === "borrower" ? "You cancelled this request." : "This request was cancelled."],
    expired: ["no", `No answer before ${shortDate(loan.startDate)}, so the request expired.`],
  };
  return (
    <div className="thread">
      <div className="msg me">{who} asked to borrow the {tool} {loan.startDate === loan.endDate ? `on ${shortDate(loan.startDate)}` : `from ${shortDate(loan.startDate)} to ${shortDate(loan.endDate)}`}.
        <Note text={asked?.note} /><small><When at={asked?.at ?? loan.requestedAt} /></small></div>
      <div className="check"><Icon name="check" />Dates checked: free, no overlapping loans</div>
      {loan.status === "requested" && children}
      {later.map((s, i) => {
        // loans.override marks its steps "By an admin"; say so instead of crediting the owner or borrower
        const admin = s.note?.match(/^By an admin(?:: (.*)|.)$/s);
        const [tone, text] = admin ? [said[s.status]?.[0] ?? "ok", ADMIN_SAID[s.status] ?? `An admin set it to ${s.status}.`] : said[s.status] ?? ["ok", s.status];
        return (
          <div key={i} className={`msg ${tone}`}>{text}<Note text={admin ? admin[1] : s.note} />{s.at > 0 && <small><When at={s.at} /></small>}</div>
        ); })}
      {loan.status !== "requested" && children}
      {loan.status !== "requested" && loan.activity.length > 0 && <ActivityList items={loan.activity} />}
    </div>
  );
}
