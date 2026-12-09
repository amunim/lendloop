import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui";

/** A dashboard card: title, count, a "View all" link to the full page, and its rows. */
export function Panel({ id, title, href, count, children }: { id?: string; title: string; href?: string; count?: number; children: ReactNode }) {
  return (
    <section className="panel" id={id} aria-label={title}>
      <header className="panel__head">
        <h2>{title}</h2>
        {count !== undefined && <span className="panel__count">{count}</span>}
        <span className="spacer" />
        {href && <Link href={href} className="panel__more">View all<Icon name="arrow" /></Link>}
      </header>
      {children}
    </section>
  );
}
