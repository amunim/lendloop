"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { Icon, When } from "@/components/ui";
import { age, dayRange, shortDate } from "@/lib/dates";

export type Feed = FunctionReturnType<typeof api.automation.feed>;
type Item = Feed["items"][number];

// What each message said, from the side that got it. Owners also see the reminders their borrowers got.
function say(i: Item): { icon: Parameters<typeof Icon>[0]["name"]; text: ReactNode; sub: string; tone?: string } {
  const t = <b>{i.toolName}</b>, who = <b>{i.other}</b>, dates = dayRange(i.startDate, i.endDate);
  const late = `${i.daysLate} day${i.daysLate === 1 ? "" : "s"} late`;
  if (i.kind === "reminder") return i.role === "owner"
    ? { icon: "clock", tone: "bad", text: <>Reminder sent to {who}: your {t} is {late}</>, sub: `Was due ${shortDate(i.endDate)}` }
    : { icon: "clock", tone: "bad", text: <>Please return the {t} to {who}. It is {late}</>, sub: "A reminder goes out each morning until it is back" };
  if (i.role === "owner") switch (i.kind) {
    case "requested": return { icon: "inbox", tone: "hl", text: <>{who} asked to borrow your {t}</>, sub: dates };
    case "cancelled": return { icon: "send", text: <>The request for your {t} was cancelled</>, sub: dates };
    case "returned": return { icon: "check", text: <>Your {t} is marked returned</>, sub: `From ${i.other}` };
  }
  switch (i.kind) {
    case "approved": return { icon: "check", tone: "on", text: <>{who} approved your request for the {t}</>, sub: dates };
    case "declined": return { icon: "send", text: <>{who} can&apos;t lend the {t} this time</>, sub: dates };
    case "returned": return { icon: "check", text: <>The {t} is marked returned. Thanks for bringing it back</>, sub: `To ${i.other}` };
    case "cancelled": return { icon: "send", text: <>Your request for the {t} was cancelled</>, sub: dates };
    case "expired": return { icon: "clock", text: <>{who} didn&apos;t answer your request for the {t} in time</>, sub: `${dates} · try other dates or another lender` };
  }
  return { icon: "send", text: <>Update on the {t}</>, sub: dates };
}

// The bell above the user card: a count of what is new, and a panel beside the sidebar with every message.
export default function Notifications({ feed, onSeen }: { feed: Feed | undefined; onSeen?: () => void }) {
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState(0); // fixed while the panel is open, so new items keep their dot
  const box = useRef<HTMLDivElement>(null);
  const fresh = feed ? feed.items.filter((i) => i.at > Math.max(feed.seenAt, seenAt)).length : 0;

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", close);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", close); };
  }, [open]);

  const toggle = () => {
    if (!open && feed) { setSeenAt(feed.seenAt); onSeen?.(); }
    if (open) setSeenAt(Date.now());
    setOpen(!open);
  };

  return (
    <div className="bell" ref={box}>
      <button type="button" className={`bell__btn${open ? " on" : ""}`} onClick={toggle} aria-expanded={open} aria-haspopup="dialog">
        <Icon name="bell" />Notifications{fresh > 0 && <em className="hot">{fresh}</em>}
      </button>
      {open && (
        <div className="bell__panel" role="dialog" aria-label="Notifications">
          <header><b>Notifications</b><span>{feed?.items.length ?? 0}</span></header>
          {!feed ? <p className="bell__empty"><i className="sk" style={{ width: "70%" }} /></p>
            : feed.items.length === 0 ? <p className="bell__empty">Messages about your loans show here: requests, approvals and reminders.</p>
            : (
              <ul>
                {feed.items.map((i) => {
                  const m = say(i);
                  return (
                    <li key={i.id} className={i.at > seenAt ? "new" : ""}>
                      <Link href={i.role === "owner" ? `/incoming?loan=${i.loanId}` : "/my-requests"} onClick={() => setOpen(false)}>
                        <span className={`bell__ico${m.tone ? " " + m.tone : ""}`}><Icon name={m.icon} /></span>
                        <span className="bell__text"><span>{m.text}</span><small>{m.sub} · <When at={i.at} /></small></span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
        </div>
      )}
    </div>
  );
}
