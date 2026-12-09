"use client";

import type { ReactNode } from "react";
import { Icon } from "./Icon";

/** An optional note sent with an answer, a return or a request. */
export function NoteField({ value, onChange, label, placeholder }: { value: string; onChange: (v: string) => void; label: string; placeholder: string }) {
  return (
    <label className="note-in"><small>{label}</small>
      <textarea rows={2} maxLength={500} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} /></label>
  );
}

// The search bar of every list page: a text box, then the page's own filters as segments.
export function SearchBar({ q, onQ, label = "Search", placeholder, onClear, children }: {
  q: string; onQ: (q: string) => void; label?: string; placeholder: string; onClear?: () => void; children?: ReactNode;
}) {
  return (
    <div className="filters">
      <div className="find" role="search">
        <label className="find__seg find__q"><small>{label}</small>
          <span className="find__in"><Icon name="search" /><input type="search" placeholder={placeholder} value={q} onChange={(e) => onQ(e.target.value)} /></span></label>
        {children}
      </div>
      {onClear && <button type="button" className="link" onClick={onClear}>Clear all</button>}
    </div>
  );
}
