import { Icon, When, type IconName } from "@/components/ui";
import type { DashboardData } from "../_lib/useDashboardData";
import { ROWS, type Summary } from "../_lib/summary";
import { Panel, PanelEmpty } from "./Panel";

const LABEL: Record<string, string> = {
  notification: "Message sent", reminder: "Reminder sent", delivery_failed: "Message failed", workflow_error: "Workflow error",
};

function LogRow({ kind, failed, text, at }: { kind: string; failed: boolean; text: string; at: number }) {
  const icon: IconName = kind === "reminder" ? "clock" : failed ? "alert" : "send";
  return (
    <li>
      <span className={`ico${failed ? " bad" : ""}`}><Icon name={icon} /></span>
      <span><b>{LABEL[kind] ?? kind}</b> <span>· {text}</span></span>
      <When at={at} />
    </li>
  );
}

/** What n8n delivered or failed to, for admins. */
export function AutomationPanel({ recent }: { recent: DashboardData["recent"] }) {
  return (
    <Panel title="Automation" href="/admin" count={recent?.failed || undefined}>
      {recent === undefined ? <div className="nothing"><i className="sk" style={{ width: "60%" }} /></div>
        : recent.runs.length === 0 ? <PanelEmpty icon="shield" text="Messages and reminders n8n sends show here, delivered or failed." />
        : <ul className="log">
            {recent.runs.slice(0, ROWS).map((r) => (
              <LogRow key={r.id} kind={r.kind} failed={r.status === "failed"} text={r.status === "failed" ? r.detail ?? "" : "delivered"} at={r.at} />
            ))}
          </ul>}
    </Panel>
  );
}

/** Messages and reminders sent about my loans, newest first. */
export function ActivityPanel({ activity }: { activity: Summary["activity"] }) {
  return (
    <Panel title="Activity">
      {activity.length === 0 ? <PanelEmpty icon="send" text="Messages and reminders LendLoop sends for your loans show here." />
        : <ul className="log">
            {activity.map((a, i) => (
              <LogRow key={i} kind={a.kind} failed={a.status === "failed"} text={a.detail ? `${a.tool}, ${a.detail}` : a.tool} at={a.at} />
            ))}
          </ul>}
    </Panel>
  );
}
