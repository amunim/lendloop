import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { CatIcon, Cell, Person, TableRow, ToolStatus } from "@/components/ui";
import { CATEGORY_LABELS } from "@/lib/format";

export type ShelfTool = FunctionReturnType<typeof api.tools.browse>["page"][number];

export function BrowseRow({ t, onOpen }: { t: ShelfTool; onOpen: () => void }) {
  return (
    <TableRow onOpen={onOpen}>
      <CatIcon cat={t.category} />
      <Cell title={t.name} sub={t.description} />
      <span className="muted opt">{CATEGORY_LABELS[t.category]}</span>
      <Person className="who opt" name={t.ownerName} you={t.mine} trusted={t.ownerTrusted} />
      <span className="muted opt">{t.condition}</span>
      <ToolStatus tool={t} />
    </TableRow>
  );
}
