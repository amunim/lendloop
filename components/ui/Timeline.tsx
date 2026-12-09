"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

export type TimelineTone = "" | "on" | "hl" | "bad";
export type TimelineItem = {
  key: string;
  /** the dot's colour: on (green), hl (amber), bad (red), or grey */
  tone: TimelineTone;
  icon: IconName;
  title: ReactNode;
  /** the line under the title: dates, when it was asked */
  meta?: ReactNode;
  /** anything below that: notes, messages sent */
  extra?: ReactNode;
  /** on the right: how it went */
  aside?: ReactNode;
  /** the whole step opens this page */
  href?: string;
};

/** Steps down a line, newest first: a dot with an icon, a title, what happened under it. One look for every history in the app. */
export function Timeline({ items, label }: { items: TimelineItem[]; label?: string }) {
  return (
    <ol className="journey" aria-label={label}>
      {items.map((it) => {
        const body = <>
          <span className={`journey__dot ${it.tone}`}><Icon name={it.icon} /></span>
          <div className="journey__text">
            <div className="journey__line">{it.title}</div>
            {it.meta && <small>{it.meta}</small>}
            {it.extra}
          </div>
          {it.aside && <span className="journey__aside">{it.aside}</span>}
          {it.href && <Icon name="chevron" />}
        </>;
        return <li key={it.key} className={it.href ? "is-link" : undefined}>{it.href ? <Link href={it.href}>{body}</Link> : body}</li>;
      })}
    </ol>
  );
}
