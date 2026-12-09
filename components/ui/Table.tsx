"use client";

import type { CSSProperties, ReactNode } from "react";
import { Icon } from "./Icon";

/** A page's head: its icon, title, one line about it with the count, and whatever sits on the right (tabs, a button). */
export function PageHead({ icon, title, note, count, children }: { icon: ReactNode; title: string; note: ReactNode; count?: ReactNode; children?: ReactNode }) {
  return (
    <div className="head">
      {icon}
      <div><h1>{title}</h1><p>{note} {count}</p></div>
      {children}
    </div>
  );
}

/** "12 in all", or "3 match" while filtered. Nothing while the total is unknown. */
export const Count = ({ total, filtered, noun = "in all" }: { total: number | null; filtered: boolean; noun?: string }) =>
  total === null ? null : <span className="count">{total} {filtered ? "match" : noun}</span>;

/** A row that opens its drawer, with the chevron at the end. */
export function TableRow({ onOpen, highlight, children }: { onOpen: () => void; highlight?: boolean; children: ReactNode }) {
  return (
    <li>
      <button type="button" className={`row${highlight ? " new" : ""}`} onClick={onOpen} aria-haspopup="dialog">
        {children}<span className="go opt"><Icon name="chevron" /></span>
      </button>
    </li>
  );
}

/**
 * Every list page: the head, a search bar, column labels, a page of rows and the pager,
 * or the empty state when there is nothing yet. Drawers go after it, inside `children` of the page.
 */
export function TablePage({ cols, head, error, empty, search, columns, pager, rows, children }: {
  cols: string; head: ReactNode; error?: string;
  /** shown instead of the list when there is nothing at all (not when a search finds nothing) */
  empty?: ReactNode | false;
  search: ReactNode; columns: ReactNode[]; pager: ReactNode; rows: ReactNode; children?: ReactNode;
}) {
  return (
    <div className="table" style={{ "--cols": cols } as CSSProperties}>
      {head}
      {error && <p className="error state">{error}</p>}
      {empty ? (typeof empty === "string" ? <p className="empty">{empty}</p> : empty) : <>
        {search}
        {/* labels only: hidden from screen readers; sort buttons stay reachable */}
        <div className="cols" aria-hidden={columns.every((c) => typeof c === "string") || undefined}>{columns.map((c, i) => <span key={i}>{c}</span>)}</div>
        <ul className="rows">{rows}</ul>
        {pager}
      </>}
      {children}
    </div>
  );
}
