"use client";

import type { ReactNode } from "react";

const PATHS: Record<string, ReactNode> = {
  inbox: <><path d="M2.5 9h3l1 1.5h3l1-1.5h3" /><path d="M2.5 9 4 3.5h8L13.5 9v3.5h-11z" /></>,
  list: <path d="M3 4.5h10M3 8h10M3 11.5h6" />,
  clock: <><circle cx="8" cy="8" r="5.5" /><path d="M8 5v3l2 1.5" /></>,
  search: <><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></>,
  check: <path d="m3.5 8.4 2.8 2.8 6.2-6.4" />,
  shield: <><path d="M8 1.8 13 4v3.6c0 3-2.1 5.4-5 6.6-2.9-1.2-5-3.6-5-6.6V4z" /><path d="m5.8 8 1.6 1.6 3-3.2" /></>,
  send: <path d="M14 2 7 9M14 2l-4.5 12-2.5-5-5-2.5z" />,
  alert: <><path d="M8 2.5 14 13H2z" /><path d="M8 6.5v3M8 11.2v.1" /></>,
  people: <><circle cx="6" cy="5.5" r="2.5" /><path d="M1.5 13.5c0-2.5 2-4.5 4.5-4.5s4.5 2 4.5 4.5" /><path d="M10.5 3.2a2.5 2.5 0 0 1 0 4.6M12 9.3c1.5.6 2.5 2.2 2.5 4.2" /></>,
  plus: <path d="M8 3v10M3 8h10" />,
  bell: <><path d="M4 11V7.5a4 4 0 0 1 8 0V11l1 1.5H3z" /><path d="M6.5 14.2h3" /></>,
  grid: <><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1.2" /><rect x="9" y="2.5" width="4.5" height="4.5" rx="1.2" /><rect x="2.5" y="9" width="4.5" height="4.5" rx="1.2" /><rect x="9" y="9" width="4.5" height="4.5" rx="1.2" /></>,
  arrow: <path d="M3.5 8h9M9 4.5 12.5 8 9 11.5" />,
  out: <><path d="M9.5 3.5H12.5v3" /><path d="M12.5 3.5 7.5 8.5" /><path d="M11 9.5v3h-7.5v-7.5h3" /></>,
  x: <path d="M4 4l8 8M12 4l-8 8" />,
  chevron: <path d="m6 3.5 4.5 4.5L6 12.5" />,
  edit: <path d="M10.5 3 13 5.5 6 12.5H3.5V10z" />,
  trash: <><path d="M2.5 4.5h11M6.5 4.5V3h3v1.5" /><path d="M4 4.5 4.8 13.5h6.4L12 4.5" /></>,
  // one per shelf (lib/format CATEGORIES)
  "power-tools": <><path d="M2.5 4.5h7.5v3.5H2.5z" /><path d="M10 5.5h3.5M10 7h2" /><path d="M4.5 8v5.5h2.5l-.5-5.5" /></>,
  "hand-tools": <><path d="m9 2.5 4.5 4.5-1.6 1.6L7.4 4.1z" /><path d="m8.2 5.3-5.7 5.7 2.5 2.5 5.7-5.7" /></>,
  garden: <><path d="M8 14V8" /><path d="M8 8c0-3 2-5 5.5-5 0 3.5-2 5-5.5 5z" /><path d="M8 10.5C8 8.2 6.5 6.5 3 6.5c0 2.7 1.5 4 5 4z" /></>,
  kitchen: <><path d="M3 7h10v4.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M1.5 8.5H3M13 8.5h1.5M6 5V3.5M8 5V2.5M10 5V3.5" /></>,
  camping: <><path d="M1.5 13.5h13M3 13.5 8 3.5l5 10" /><path d="M8 9 6.5 13.5M8 9l1.5 4.5" /></>,
  cleaning: <><path d="M8 2v3.5M8 10.5V14M2 8h3.5M10.5 8H14" /><path d="m4 4 1.8 1.8M10.2 10.2 12 12M12 4l-1.8 1.8M5.8 10.2 4 12" /></>,
  other: <><path d="M2.5 5 8 2.5 13.5 5v6L8 13.5 2.5 11z" /><path d="M2.5 5 8 7.5 13.5 5M8 7.5v6" /></>,
};
/** The page's own icon, in its tinted tile: the same icon as its sidebar link. */
export const PageIcon = ({ name }: { name: keyof typeof PATHS }) => <span className="cat" data-page={name} aria-hidden="true"><Icon name={name} /></span>;

export type IconName = keyof typeof PATHS;

export const Icon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg className="ic" viewBox="0 0 16 16" aria-hidden="true">{PATHS[name]}</svg>
);

export const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#0e4f3a" /><rect x="8" y="9" width="16" height="4" rx="2" fill="#f8f7f1" /><rect x="8" y="15" width="16" height="4" rx="2" fill="#f8f7f1" opacity=".75" /><rect x="8" y="21" width="16" height="4" rx="2" fill="#f8f7f1" opacity=".5" /></svg>
);

// A shelf's icon on its own tint (the colours are in globals.css, [data-cat]).
export const CatIcon = ({ cat, lg }: { cat: string; lg?: boolean }) => (
  <span className={`cat${lg ? " lg" : ""}`} data-cat={cat} aria-hidden="true"><Icon name={cat in PATHS ? cat : "other"} /></span>
);

// A sheet from the right (or, with modal, a centred dialog), on the native <dialog>: focus stays inside, Escape and a backdrop click close it.
