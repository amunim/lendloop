"use client";

import type { ReactNode } from "react";
import { Icon } from "./Icon";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
const tone = (name: string) => ([...name].reduce((h, c) => h + c.charCodeAt(0), 0) % 5) + 1;

/** Initials on a colour picked from the name, so a person looks the same on every page. */
export const Avatar = ({ name, lg }: { name: string; lg?: boolean }) => (
  <span className={`av${lg ? " lg" : ""}`} data-tone={tone(name)} aria-hidden="true">{initials(name)}</span>
);

/** A name with its line under it: the title of a row's first cell. */
export const Cell = ({ title, sub, className = "" }: { title: ReactNode; sub?: ReactNode; className?: string }) => (
  <span className={`cell ${className}`.trim()}><b>{title}</b>{sub && <small>{sub}</small>}</span>
);

/** A person in a row: avatar, name ("You" when it is me), and the Trusted Lender mark or a line about them. */
export function Person({ name, you, trusted, sub, className = "who" }: { name: string; you?: boolean; trusted?: boolean; sub?: ReactNode; className?: string }) {
  return (
    <span className={className}>
      <Avatar name={name} />
      <span className="cell">
        <b>{you ? "You" : name}</b>
        {trusted ? <small className="trusted"><Icon name="shield" />Trusted Lender</small> : sub && <small>{sub}</small>}
      </span>
    </span>
  );
}
