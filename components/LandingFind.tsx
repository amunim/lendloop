"use client";

// The landing page's find bar (public/index.html mounts it; scripts/build-find.mjs bundles it).
// Convex searches as you type; picking a tool or pressing Enter goes to sign-in, then to Browse with the same filters.
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { FindBar } from "@/components/FindBar";
import { CatIcon, useRange } from "@/components/ui";
import { CATEGORY_LABELS } from "@/lib/format";

type Hit = { name: string; category: string };

function LandingFind() {
  const [q, setQ] = useState("");
  const [shelf, setShelf] = useState("");
  const [condition, setCondition] = useState("");
  const dates = useRange(null);
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState(-1);
  const seq = useRef(0);
  const free = dates.range && !dates.picking ? dates.range : null;

  const filters = (extra: Record<string, string> = {}) => new URLSearchParams(Object.entries({
    q: q.trim(), category: shelf, condition, from: free?.start ?? "", to: free?.end ?? "", ...extra,
  }).filter(([, v]) => v));
  const go = (extra?: Record<string, string>) => {
    const qs = filters(extra).toString();
    location.href = `/sign-in?redirect_url=${encodeURIComponent(`/tools${qs ? `?${qs}` : ""}`)}`;
  };

  useEffect(() => {
    const mine = ++seq.current;
    if (!q.trim()) { setHits(null); return; }
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/public-tools?${filters()}`);
        const list: Hit[] = r.ok ? await r.json() : [];
        if (mine === seq.current) { setHits(list); setSel(-1); }
      } catch {}
    }, 200);
    return () => clearTimeout(t);
  }, [q, shelf, condition, free?.start, free?.end]); // filters() reads exactly these

  const shown = open && hits !== null;
  function keys(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") return setOpen(false);
    if (e.key === "Enter") { e.preventDefault(); return sel >= 0 && hits?.[sel] ? go({ q: hits[sel].name, category: hits[sel].category }) : go(); }
    if (!shown || !hits?.length || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
    e.preventDefault();
    setSel((s) => (s + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length);
  }

  return (
    <div className="lf__row">
      <FindBar q={q} setQ={(v) => { setQ(v); setOpen(true); }} shelf={shelf} setShelf={setShelf} condition={condition} setCondition={setCondition} dates={dates}
        input={{ onKeyDown: keys, onFocus: () => setOpen(true), onBlur: () => setOpen(false), autoComplete: "off", role: "combobox", "aria-expanded": shown, "aria-controls": "lf-hits", maxLength: 80, "aria-label": "Search tools" }}>
        {shown && (
          <ul className="menu lf__hits" id="lf-hits" role="listbox" aria-label="Matching tools">
            {hits.length ? hits.map((h, i) => (
              <li key={`${h.name}-${i}`} role="option" aria-selected={i === sel} className={i === sel ? "on" : ""}
                onMouseEnter={() => setSel(i)} onMouseDown={(e) => { e.preventDefault(); go({ q: h.name, category: h.category }); }}>
                <CatIcon cat={h.category} /><span>{h.name}</span><em>{CATEGORY_LABELS[h.category]}</em>
              </li>
            )) : <li className="lf__none">Nothing matches “{q.trim()}” yet.</li>}
          </ul>
        )}
      </FindBar>
    </div>
  );
}

const root = document.getElementById("find-root");
if (root) createRoot(root).render(<LandingFind />);
