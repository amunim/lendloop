import Link from "next/link";
import { Icon } from "@/components/ui";
import type { NextStep as Step } from "../_lib/summary";

function greeting(now: Date) {
  const hour = now.getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

/** The dashboard's headline: hello, today's date, and the one thing to do next. */
export function NextStep({ name, step }: { name: string; step: Step }) {
  const now = new Date();
  const firstName = name.split(/\s+/)[0];
  const date = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  return (
    <section className="today" aria-label="Next step">
      <div className="today__text">
        <p className="today__hi">{greeting(now)}, {firstName} · {date}</p>
        <h1>{step.title}</h1>
        <p>{step.text}</p>
      </div>
      <div className="today__acts">
        <Link className="btn light" href={step.href}>{step.cta}<Icon name="arrow" /></Link>
        {step.href !== "/tools" && <Link className="btn ghost" href="/tools">Browse shelves</Link>}
      </div>
    </section>
  );
}
