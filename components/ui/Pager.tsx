"use client";

import { useRef, useState } from "react";
import { useQuery } from "convex/react";
import type { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server";
import { Icon } from "./Icon";

/** Previous and Next over server pages: Convex pages by cursor, so there is no "jump to page 7". */
export function Pager({ at, from, count, total, hasNext, onPrev, onNext }: {
  at: number; from: number; count: number; total: number | null; hasNext: boolean; onPrev: () => void; onNext: () => void;
}) {
  return (
    <nav className="pager" aria-label="Pages">
      <span className="muted">{count === 0 && at === 0 ? "Nothing matches" : `Showing ${from + 1}–${from + count}${total !== null ? ` of ${total}` : ""}`}</span>
      <span className="spacer" />
      <button type="button" className="pager__prev" aria-label="Previous page" disabled={at === 0} onClick={onPrev}><Icon name="chevron" /></button>
      <span className="muted pager__at">Page {at + 1}</span>
      <button type="button" aria-label="Next page" disabled={!hasNext} onClick={onNext}><Icon name="chevron" /></button>
    </nav>
  );
}

type Paged = { page: unknown[]; isDone: boolean; continueCursor: string; total: number | null };

/**
 * One page of a list Convex searches, filters and pages. Previous/Next walk a stack of cursors; any change to the
 * arguments (a search, a filter, a sort) starts again at page 1. The last page stays on screen while the next loads.
 */
export function useServerPage<Q extends FunctionReference<"query">>(query: Q, args: Omit<FunctionArgs<Q>, "paginationOpts"> | "skip", size: number) {
  type R = FunctionReturnType<Q> & Paged;
  const key = JSON.stringify(args);
  const [walk, setWalk] = useState<{ key: string; cursors: (string | null)[]; counts: number[] }>({ key, cursors: [null], counts: [] });
  const w = walk.key === key ? walk : { key, cursors: [null], counts: [] };
  const res: R | undefined = useQuery(query, ...([args === "skip" ? "skip" : { ...args, paginationOpts: { numItems: size, cursor: w.cursors.at(-1)! } }] as never));
  const last = useRef<R | undefined>(undefined);
  if (res !== undefined) last.current = res;
  const data = res ?? last.current;
  const at = w.cursors.length - 1;
  const pager = data && (
    <Pager at={at} from={w.counts.reduce((a, b) => a + b, 0)} count={data.page.length} total={data.total} hasNext={!data.isDone}
      onPrev={() => setWalk({ key, cursors: w.cursors.slice(0, -1), counts: w.counts.slice(0, -1) })}
      onNext={() => setWalk({ key, cursors: [...w.cursors, data.continueCursor], counts: [...w.counts, data.page.length] })} />
  );
  return { data, loading: res === undefined, pager };
}
