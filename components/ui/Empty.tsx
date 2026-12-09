"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

/** A page with nothing in it yet: what will show here, how it gets here, and the one way to start. */
export function EmptyState({ icon, title, text, steps, children }: {
  icon: IconName; title: string; text: string; steps?: [IconName, string][]; children?: ReactNode;
}) {
  return (
    <div className="void">
      <span className="void__art" aria-hidden="true"><i /><i /><b><Icon name={icon} /></b></span>
      <h2>{title}</h2>
      <p>{text}</p>
      {steps && (
        <ol className="void__steps">
          {steps.map(([i, s]) => <li key={s}><span><Icon name={i} /></span>{s}</li>)}
        </ol>
      )}
      {children && <div className="void__acts">{children}</div>}
    </div>
  );
}

/** An empty card or chart: one line on what lands here, and at most one way to fill it. */
export function Empty({ icon, text, cta }: { icon: IconName; text: string; cta?: { href: string; label: string } }) {
  return (
    <div className="nothing">
      <span className="nothing__ico"><Icon name={icon} /></span>
      <p>{text}</p>
      {cta && <Link className="btn primary sm" href={cta.href}>{cta.label}</Link>}
    </div>
  );
}
