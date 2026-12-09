import { ActivityList, Empty } from "@/components/ui";
import type { DashboardData } from "../_lib/useDashboardData";
import { ROWS, type Summary } from "../_lib/summary";
import { Panel } from "./Panel";

/** What n8n delivered or failed to, for admins. */
export function AutomationPanel({ recent }: { recent: DashboardData["recent"] }) {
  return (
    <Panel title="Automation" href="/admin" count={recent?.failed || undefined}>
      {recent === undefined ? <div className="nothing"><i className="sk" style={{ width: "60%" }} /></div>
        : recent.runs.length === 0 ? <Empty icon="shield" text="Messages and reminders n8n sends show here, delivered or failed." />
        : <ActivityList items={recent.runs.slice(0, ROWS)} text={(r) => (r.status === "failed" ? r.detail ?? "" : "delivered")} />}
    </Panel>
  );
}

/** Messages and reminders sent about my loans, newest first. */
export function ActivityPanel({ activity }: { activity: Summary["activity"] }) {
  return (
    <Panel title="Activity">
      {activity.length === 0 ? <Empty icon="send" text="Messages and reminders LendLoop sends for your loans show here." />
        : <ActivityList items={activity} text={(a) => (a.detail ? `${a.tool}, ${a.detail}` : a.tool)} />}
    </Panel>
  );
}
