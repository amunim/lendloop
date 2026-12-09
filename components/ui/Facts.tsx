"use client";

import type { ReactNode } from "react";

/** The boxed facts at the top of a drawer: Shelf, Condition, Lender… */
export const Facts = ({ items }: { items: [label: string, value: ReactNode][] }) => (
  <dl className="facts">
    {items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
  </dl>
);

/** A titled block inside a drawer or a detail pane. */
export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section><h3>{title}</h3>{children}</section>
);
