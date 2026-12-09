export type AdminView = "loans" | "lenders" | "listings" | "automation";

const TABS: [AdminView, string][] = [["loans", "Loans"], ["lenders", "Lenders"], ["listings", "Listings"], ["automation", "Automation"]];

/** The admin's four views; Automation carries a count of failures. */
export function AdminTabs({ view, onChange, failed }: { view: AdminView; onChange: (v: AdminView) => void; failed?: number }) {
  return (
    <div className="tabs" role="tablist" aria-label="Admin view">
      {TABS.map(([v, label]) => (
        <button key={v} role="tab" aria-selected={view === v} onClick={() => onChange(v)}>
          {label}{v === "automation" && !!failed && <em className="hot">{failed}</em>}
        </button>
      ))}
    </div>
  );
}
