import { Avatar, Status } from "@/components/ui";
import { trust } from "@/convex/lib/standing";
import { plural } from "@/lib/format";
import type { Id } from "@/convex/_generated/dataModel";
import type { Borrower } from "../_lib/history";

function summary(b: Borrower) {
  const lent = b.loans ? plural(b.loans, "loan") : `asked ${plural(b.asked, "time")}, nothing lent yet`;
  const late = b.late + b.overdue;
  return late ? `${lent} · ${late} late` : lent;
}

/** The people column: one button per borrower, a ping when they wait for an answer. */
export function BorrowerList({ people, selected, onPick }: { people: Borrower[]; selected: Id<"users">; onPick: (id: Id<"users">) => void }) {
  return (
    <ul className="people__list" aria-label="Borrowers">
      {people.map((b) => {
        const standing = trust(b);
        const on = b.borrowerId === selected;
        return (
          <li key={b._id}>
            <button type="button" className={on ? "on" : ""} aria-current={on || undefined} onClick={() => onPick(b.borrowerId)}>
              <Avatar name={b.name} />
              <span className="cell"><b>{b.name}{b.waiting && <i className="ping" title="Waiting for your answer" />}</b><small>{summary(b)}</small></span>
              <Status kind={standing.kind}>{standing.label}</Status>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
