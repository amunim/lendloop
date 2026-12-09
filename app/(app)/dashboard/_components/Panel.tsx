import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui";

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

/** What an empty card says, with at most one way to fill it. */
export function PanelEmpty({ icon, text, cta }: { icon: IconName; text: string; cta?: { href: string; label: string } }) {
  return (
    <div className="nothing">
      <span className="nothing__ico"><Icon name={icon} /></span>
      <p>{text}</p>
      {cta && <Link className="btn primary sm" href={cta.href}>{cta.label}</Link>}
    </div>
  );
}
