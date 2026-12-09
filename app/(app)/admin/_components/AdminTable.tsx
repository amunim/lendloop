import type { ReactNode } from "react";
import { Drawer, FindBar, Icon, PageIcon } from "@/components/ui";

/**
 * One page shape for every admin list: a head with the tabs, a search box, column labels,
 * a page of rows, the pager, and a drawer for the row that is open.
 */
export function AdminTable({ cols, title, note, tabs, columns, empty, isEmpty, q, setQ, placeholder, pager, error, drawer, drawerLabel, onClose, children }: {
  cols: string; title: string; note: ReactNode; tabs: ReactNode; columns: string[];
  empty: string; isEmpty: boolean; q: string; setQ: (q: string) => void; placeholder: string;
  pager: ReactNode; error: string; drawer: ReactNode; drawerLabel: string; onClose: () => void; children: ReactNode;
}) {
  return (
    <div className="table" style={{ "--cols": cols } as React.CSSProperties}>
      <div className="head"><PageIcon name="shield" /><div><h1>{title}</h1><p>{note}</p></div>{tabs}</div>
      {error && !drawer && <p className="error state">{error}</p>}
      {isEmpty ? <p className="empty">{empty}</p> : <>
        <FindBar q={q} onQ={setQ} placeholder={placeholder} onClear={q ? () => setQ("") : undefined} />
        <div className="cols" aria-hidden="true">{columns.map((c, i) => <span key={i}>{c}</span>)}</div>
        <ul className="rows">{children}</ul>
        {pager}
      </>}
      <Drawer open={!!drawer} onClose={onClose} label={drawerLabel}>{drawer}</Drawer>
    </div>
  );
}

/** A row that opens its drawer. */
export function AdminRow({ onOpen, children }: { onOpen: () => void; children: ReactNode }) {
  return (
    <li><button type="button" className="row" onClick={onOpen} aria-haspopup="dialog">
      {children}<span className="go opt"><Icon name="chevron" /></span>
    </button></li>
  );
}

/** "12 in all", or "3 match" while searching. */
export const Count = ({ total, searching }: { total: number | null; searching: boolean }) =>
  total === null ? null : <span className="count">{total} {searching ? "match" : "in all"}</span>;
