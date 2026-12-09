"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { Icon } from "./Icon";

/** Closes a dropdown on a click outside it or on Escape. */
export function useDismiss(open: boolean, close: () => void, ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", out); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", out); document.removeEventListener("keydown", esc); };
  }, [open, close, ref]);
}

/** The app's dropdown: a button and a listbox in our own menu style, with arrow keys, Enter and Escape. */
export function Select<T extends string>({ value, options, onChange, label }: {
  value: T; options: { value: T; label: string; icon?: ReactNode }[]; onChange: (v: T) => void; label: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<React.CSSProperties>({});
  const ref = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const close = () => setOpen(false);
  useDismiss(open, close, ref);
  const current = options.find((o) => o.value === value) ?? options[0];
  // Fixed to the viewport so a dialog's scroll area can't clip it; opens upward when there's no room below.
  const show = () => {
    const box = (ref.current?.closest(".find__seg") ?? ref.current)!.getBoundingClientRect();
    const room = window.innerHeight - box.bottom, tall = Math.min(300, options.length * 34 + 8);
    setPos({ left: box.left, minWidth: box.width, ...(room < tall + 12 && box.top > room ? { bottom: window.innerHeight - box.top + 6 } : { top: box.bottom + 6 }) });
    setActive(Math.max(0, options.indexOf(current)));
    setOpen(true);
  };
  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    const away = (e: Event) => { if (!list.current?.contains(e.target as Node)) setOpen(false); }; // the page scrolled under it
    window.addEventListener("scroll", away, true); window.addEventListener("resize", away);
    return () => { window.removeEventListener("scroll", away, true); window.removeEventListener("resize", away); };
  }, [open]);
  const choose = (i: number) => { onChange(options[i].value); close(); ref.current?.querySelector("button")?.focus(); };
  function keys(e: React.KeyboardEvent) {
    const move: Record<string, number> = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: options.length - 1 };
    if (e.key in move) { e.preventDefault(); setActive(Math.min(options.length - 1, Math.max(0, move[e.key]))); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(active); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); ref.current?.querySelector("button")?.focus(); } // not the dialog around it
    else if (e.key === "Tab") close();
  }
  return (
    <div className="select" ref={ref}>
      <button type="button" className="select__btn" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${current.label}`}
        onClick={() => (open ? close() : show())} onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); show(); } }}>
        {current.icon}<span>{current.label}</span><Icon name="chevron" />
      </button>
      {open && (
        <ul className="menu" role="listbox" ref={list} tabIndex={-1} style={pos} aria-label={label} aria-activedescendant={`${id}-${active}`} onKeyDown={keys}>
          {options.map((o, i) => (
            <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={o.value === value} className={i === active ? "on" : ""}
              onMouseEnter={() => setActive(i)} onClick={(e) => { e.preventDefault(); choose(i); }}>
              {o.icon}<span>{o.label}</span>{o.value === value && <Icon name="check" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
