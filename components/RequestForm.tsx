"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { errorMessage } from "@/lib/format";
import { todayUtc } from "@/convex/lib/dates";
import { Calendar, NoteField, useRange } from "@/components/ui";
import { dayRange } from "@/lib/dates";
import { overlapsAny } from "@/lib/loans";

export default function RequestForm({ toolId, toolName, lender, dates, onDone }: { toolId: Id<"tools">; toolName: string; lender: string; dates?: { start: string; end: string }; onDone: () => void }) {
  const request = useMutation(api.loans.request);
  const taken = useQuery(api.loans.booked, { toolId }) ?? [];
  const today = todayUtc();
  const { range, picking, crossed, pick } = useRange(dates ?? { start: today, end: today }, taken);
  const { start, end } = range!;
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    try { await request({ toolId, startDate: start, endDate: end, note }); onDone(); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }
  const clash = overlapsAny(start, end, taken);
  const events = [
    { date: start, title: `${toolName} to you`, sub: "Pick up from " + lender },
    { date: end, title: "Due back", sub: "A reminder goes out each morning it is late" },
  ];
  return (
    <form onSubmit={submit} className="pick">
      <p className={clash ? "error" : "muted"}>{clash ? "Someone has it on those days. Pick free days." : crossed ? "Someone has it in between, so that's your new pick-up day. Now pick the day you’ll bring it back." : picking ? "Now pick the day you’ll bring it back, or send it as a one-day loan." : "Pick the day you’ll collect it, then the day it comes back."}</p>
      <Calendar start={start} end={end} events={events} onPick={pick} min={today} taken={taken} pending={picking} />
      <NoteField label={`Note to ${lender} (optional)`} value={note} onChange={setNote} placeholder="What it's for, when you can pick it up…" />
      {error && <p className="error">{error}</p>}
      <div className="acts"><button className="primary" disabled={busy || clash}>Request {dayRange(start, end)}</button></div>
    </form>
  );
}
