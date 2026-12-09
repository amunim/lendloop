"use client";

import { BookingCalendar, ToolUse } from "@/components/charts";
import DashboardLoading from "./loading";
import { useDashboardData } from "./_lib/useDashboardData";
import { nextStep, onboardingSteps, summarize } from "./_lib/summary";
import { NextStep } from "./_components/NextStep";
import { Tiles } from "./_components/Tiles";
import { GetStarted } from "./_components/GetStarted";
import { Panel } from "./_components/Panel";
import { WaitingPanel } from "./_components/WaitingPanel";
import { ShelfPanel } from "./_components/ShelfPanel";
import { ComingBackPanel } from "./_components/ComingBackPanel";
import { ActivityPanel, AutomationPanel } from "./_components/LogPanels";

// Everything at a glance: what needs an answer, what is out, what comes back next, and what to do now.
export default function Dashboard() {
  const data = useDashboardData();
  if (!data) return <DashboardLoading />;

  const { me, incoming, listings, recent } = data;
  const s = summarize(data);
  const hasListings = listings.length > 0;

  return (
    <div className="dash">
      <NextStep name={me.name} step={nextStep(s, listings.length)} />
      <Tiles s={s} listingCount={listings.length} />

      {hasListings && (
        <Panel title="Bookings" href="/incoming" count={s.lentOut.length}>
          <BookingCalendar tools={listings} loans={incoming} />
        </Panel>
      )}
      <GetStarted steps={onboardingSteps(data)} />

      <div className="dash__grid">
        <div className="dash__col">
          <WaitingPanel waiting={s.waiting} hasListings={hasListings} />
          <ShelfPanel listings={listings} lentOut={s.lentOut} today={s.today} />
        </div>
        <div className="dash__col">
          <ComingBackPanel comingBack={s.comingBack} today={s.today} />
          {hasListings && <Panel title="Which tools get used"><ToolUse tools={listings} loans={incoming} /></Panel>}
          {me.role === "admin" && <AutomationPanel recent={recent} />}
          <ActivityPanel activity={s.activity} />
        </div>
      </div>
    </div>
  );
}
