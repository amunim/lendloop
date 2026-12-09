import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { Avatar, CatIcon, Icon, Status } from "@/components/ui";
import { avail } from "@/lib/loans";
import { CATEGORY_LABELS } from "@/lib/format";

export type ShelfTool = FunctionReturnType<typeof api.tools.browse>["page"][number];

/** The lender's name ("You" for mine) with the Trusted Lender mark. */
export const Lender = ({ t }: { t: ShelfTool }) => (
  <span className="who opt"><Avatar name={t.ownerName} />
    <span className="cell"><b>{t.mine ? "You" : t.ownerName}</b>{t.ownerTrusted && <small className="trusted"><Icon name="shield" />Trusted Lender</small>}</span>
  </span>
);

export function BrowseRow({ t, onOpen }: { t: ShelfTool; onOpen: () => void }) {
  const [label, kind] = avail(t);
  return (
    <li>
      <button type="button" className="row" onClick={onOpen} aria-haspopup="dialog">
        <CatIcon cat={t.category} />
        <span className="cell"><b>{t.name}</b><small>{t.description}</small></span>
        <span className="muted opt">{CATEGORY_LABELS[t.category]}</span>
        <Lender t={t} />
        <span className="muted opt">{t.condition}</span>
        <Status kind={kind}>{label}</Status>
        <span className="go opt"><Icon name="chevron" /></span>
      </button>
    </li>
  );
}
