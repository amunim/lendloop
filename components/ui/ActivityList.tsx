"use client";

import { Icon, type IconName } from "./Icon";
import { When } from "./Time";

export type Activity = { kind: string; status: string; detail?: string; at: number };

const KINDS: Record<string, { label: string; icon: IconName }> = {
  notification: { label: "Message sent", icon: "send" },
  reminder: { label: "Reminder sent", icon: "clock" },
  delivery_failed: { label: "Message failed", icon: "alert" },
  workflow_error: { label: "Workflow error", icon: "alert" },
};

function describe(a: Activity) {
  const known = KINDS[a.kind] ?? { label: a.kind.replace("_", " "), icon: "send" as IconName };
  return a.status === "failed" && a.kind === "notification" ? { label: "Message failed", icon: "alert" as IconName } : known;
}

/**
 * What the automation did: each message or reminder, delivered or failed, with when.
 * `text` is the line after the label (a tool name, the error); `compact` is the small list inside a timeline step.
 */
export function ActivityList<T extends Activity>({ items, text, compact, label = "Automation activity" }: {
  items: T[]; text?: (a: T) => string; compact?: boolean; label?: string;
}) {
  if (compact) return (
    <ul className="journey__msgs" aria-label={label}>
      {items.map((a, i) => { const d = describe(a); return <li key={i}><Icon name={d.icon} />{d.label} · <When at={a.at} /></li>; })}
    </ul>
  );
  return (
    <ul className="log" aria-label={label}>
      {items.map((a, i) => {
        const d = describe(a);
        const line = text ? text(a) : a.detail ?? a.status;
        return (
          <li key={i}>
            <span className={`ico${a.status === "failed" ? " bad" : ""}`}><Icon name={d.icon} /></span>
            <span><b>{d.label}</b>{line && <span> · {line}</span>}</span>
            <When at={a.at} />
          </li>
        );
      })}
    </ul>
  );
}
