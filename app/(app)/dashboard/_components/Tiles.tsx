import Link from "next/link";
import { Icon, type IconName } from "@/components/ui";
import { age, dueText } from "@/lib/dates";
import type { Summary } from "../_lib/summary";

function Tile({ href, icon, tone, n, label, sub }: { href: string; icon: IconName; tone: string; n: number; label: string; sub: string }) {
  return (
    <Link href={href} className={`tile ${tone}`}>
      <span className="tile__ico"><Icon name={icon} /></span>
      <span className="tile__label">{label}</span>
      <b className="tile__n">{n}</b>
      <span className="tile__sub">{sub}</span>
    </Link>
  );
}

function borrowingNote({ lateMine, borrowing, asked }: Summary) {
  if (lateMine.length) return `${lateMine.length} overdue`;
  if (borrowing.length) return dueText(borrowing[0].endDate); // sorted by end date
  if (asked.length) return `${asked.length} asked, not answered`;
  return "Nothing borrowed";
}

/** Four counts: what waits for an answer, what is lent out, what I borrow, my tools. */
export function Tiles({ s, listingCount }: { s: Summary; listingCount: number }) {
  const oldestAsk = Math.min(...s.waiting.map((l) => l.requestedAt));
  return (
    <div className="tiles">
      <Tile href="/incoming" icon="inbox" tone={s.waiting.length ? "amber" : "green"} n={s.waiting.length} label="Waiting for you"
        sub={s.waiting.length ? `Oldest ${age(oldestAsk)} ago` : "No open requests"} />
      <Tile href="/incoming" icon="out" tone={s.lateBack.length ? "red" : "green"} n={s.lentOut.length} label="Lent out"
        sub={s.lateBack.length ? `${s.lateBack.length} late back` : s.lentOut.length ? "All on time" : "Nothing out"} />
      <Tile href="/my-requests" icon="clock" tone={s.lateMine.length ? "red" : "ink"} n={s.borrowing.length} label="Borrowing"
        sub={borrowingNote(s)} />
      <Tile href="/my-listings" icon="list" tone="sage" n={listingCount} label="Your tools"
        sub={listingCount ? `${s.onShelf} on the shelf` : "List your first"} />
    </div>
  );
}
