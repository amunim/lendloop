"use client";

import Link from "next/link";
import { BookingCalendar, ToolUse } from "@/components/charts";
import { useState, type ReactNode } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Avatar, CatIcon, Drawer, DrawerHead, Icon, Status, When, age, stamp, dayRange, loanState, shortDate, type LoanView, avail } from "@/components/ui";
import { daysBetween, todayUtc } from "@/convex/lib/dates";
import { CATEGORY_LABELS, errorMessage } from "@/lib/format";
import DashboardLoading from "./loading";
import { useDemo } from "@/components/demo";
import { useRouter } from "next/navigation";

const LOG: Record<string, string> = {
  notification: "Message sent", reminder: "Reminder sent", delivery_failed: "Message failed", workflow_error: "Workflow error",
};

const daysUntil = (iso: string) => daysBetween(todayUtc(), iso);
const dueText = (iso: string) => {
  const d = daysUntil(iso);
  return d < 0 ? `${-d} day${d === -1 ? "" : "s"} late` : d === 0 ? "Due today" : d === 1 ? "Due tomorrow" : `Due in ${d} days`;
};

// Each card shows at most this many rows and scrolls inside; "View all" opens the full page.
const LIMIT = 10;

// Everything at a glance: what needs an answer, what is out, what comes back next, and what to do now.
export default function Dashboard() {
  // On /demo the same page reads a snapshot instead of Convex.
  const demo = useDemo();
  const router = useRouter();
  const live = !demo;
  const liveMe = useQuery(api.users.me, live ? {} : "skip");
  const liveIncoming = useQuery(api.loans.incoming, live ? {} : "skip");
  const liveMine = useQuery(api.loans.myRequests, live ? {} : "skip");
  const liveListings = useQuery(api.tools.myListings, live ? {} : "skip");
  const me = demo?.me ?? liveMe, incoming = demo?.incoming ?? liveIncoming, mine = demo?.mine ?? liveMine, listings = demo?.listings ?? liveListings;
  const isAdmin = me?.role === "admin";
  const liveRecent = useQuery(api.automation.recent, live && isAdmin ? {} : "skip");
  const recent = demo?.recent ?? liveRecent;
  const decide = useMutation(api.loans.decide);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [guide, setGuide] = useState(false);

  if (!me || !incoming || !mine || !listings) return <DashboardLoading />;

  const today = todayUtc();
  const waiting = incoming.filter((l) => l.status === "requested");
  const lentOut = incoming.filter((l) => l.status === "approved");
  const borrowing = mine.filter((l) => l.status === "approved");
  const asked = mine.filter((l) => l.status === "requested");
  const lateBack = lentOut.filter((l) => l.endDate < today);
  const lateMine = borrowing.filter((l) => l.endDate < today);
  const onShelf = listings.filter((t) => t.availability === "available").length;
  const coming = [
    ...lentOut.map((l) => ({ l, mine: false })),
    ...borrowing.map((l) => ({ l, mine: true })),
  ].sort((a, b) => a.l.endDate.localeCompare(b.l.endDate));
  const activity = [...incoming, ...mine]
    .flatMap((l) => l.activity.map((a) => ({ ...a, tool: l.toolName })))
    .sort((a, b) => b.at - a.at).slice(0, LIMIT);

  const answer = (l: LoanView, decision: "approve" | "decline") => async () => {
    if (demo) return router.push(`/incoming?loan=${l._id}`); // behind sign-in
    setError(""); setBusy(l._id + decision);
    try { await decide({ loanId: l._id as Id<"loans">, decision }); } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(null); }
  };

  // The one thing to do next, most urgent first: a tool that isn't back beats a request that can wait.
  const next: { title: string; text: string; href: string; cta: string } =
    lateMine[0] ? { title: `Return the ${lateMine[0].toolName.toLowerCase()}`, text: `${lateMine[0].ownerName} expected it back ${shortDate(lateMine[0].endDate)}. A reminder goes out each morning until it is home.`, href: "/my-requests", cta: "Open My requests" }
    : lateBack[0] ? { title: `The ${lateBack[0].toolName.toLowerCase()} is late back`, text: `${lateBack[0].borrowerName} had it until ${shortDate(lateBack[0].endDate)}. They get a reminder every morning; mark it returned when it is home.`, href: "/incoming", cta: "Open Incoming requests" }
    : waiting.length ? { title: `${waiting.length} ${waiting.length === 1 ? "neighbour is" : "neighbours are"} waiting for you`, text: `${waiting[0].borrowerName} asked for the ${waiting[0].toolName.toLowerCase()}, ${dayRange(waiting[0].startDate, waiting[0].endDate)}. Answer below and they hear back at once.`, href: "#waiting", cta: "Review requests" }
    : listings.length === 0 ? { title: "List your first tool", text: "Put one thing on the shared shelf: a drill, a ladder, a tent. Neighbours ask, you approve, LendLoop tells them.", href: "/my-listings", cta: "List a tool" }
    : { title: "You're all caught up", text: `${onShelf} of your ${listings.length} ${listings.length === 1 ? "tool is" : "tools are"} on the shelf. Need something for the weekend?`, href: "/tools", cta: "Browse shelves" };

  const steps = [
    { done: listings.length > 0, label: "List a tool you own", href: "/my-listings" },
    { done: mine.length > 0, label: "Ask to borrow something", href: "/tools" },
    { done: incoming.some((l) => l.status !== "requested"), label: "Answer a neighbour's request", href: "/incoming" },
  ];
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="dash">
      <section className="today" aria-label="Next step">
        <div className="today__text">
          <p className="today__hi">{hello}, {me.name.split(/\s+/)[0]} · {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1>{next.title}</h1>
          <p>{next.text}</p>
        </div>
        <div className="today__acts">
          <Link className="btn light" href={next.href}>{next.cta}<Icon name="arrow" /></Link>
          {next.href !== "/tools" && <Link className="btn ghost" href="/tools">Browse shelves</Link>}
        </div>
      </section>

      <div className="tiles">
        <Tile href="/incoming" icon="inbox" tone={waiting.length ? "amber" : "green"} n={waiting.length} label="Waiting for you"
          sub={waiting.length ? `Oldest ${age(Math.min(...waiting.map((l) => l.requestedAt)))} ago` : "No open requests"} />
        <Tile href="/incoming" icon="out" tone={lateBack.length ? "red" : "green"} n={lentOut.length} label="Lent out"
          sub={lateBack.length ? `${lateBack.length} late back` : lentOut.length ? "All on time" : "Nothing out"} />
        <Tile href="/my-requests" icon="clock" tone={lateMine.length ? "red" : "ink"} n={borrowing.length} label="Borrowing"
          sub={lateMine.length ? `${lateMine.length} overdue` : borrowing[0] ? dueText([...borrowing].sort((a, b) => a.endDate.localeCompare(b.endDate))[0].endDate) : asked.length ? `${asked.length} asked, not answered` : "Nothing borrowed"} />
        <Tile href="/my-listings" icon="list" tone="sage" n={listings.length} label="Your tools"
          sub={listings.length ? `${onShelf} on the shelf` : "List your first"} />
      </div>

      {error && <p className="error">{error}</p>}

      {listings.length > 0 && (
        <Panel title="Bookings" href="/incoming" count={incoming.filter((l) => l.status === "approved").length}>
          <BookingCalendar tools={listings} loans={incoming} />
        </Panel>
      )}

      {!steps.every((s) => s.done) && <>
        <button type="button" className="guide" onClick={() => setGuide(true)} style={{ "--p": steps.filter((s) => s.done).length / steps.length } as React.CSSProperties}>
          <span className="guide__ring" aria-hidden="true" />Get started<b>{steps.filter((s) => s.done).length}/{steps.length}</b>
        </button>
        <Drawer sheet open={guide} onClose={() => setGuide(false)} label="Get started">
          <DrawerHead icon={<span className="nothing__ico"><Icon name="check" /></span>} title="Get started"
            sub={`${steps.filter((s) => s.done).length} of ${steps.length} done. Three steps and you're lending.`} onClose={() => setGuide(false)} />
          <ol className="steps">
            {steps.map((s) => (
              <li key={s.label} className={s.done ? "done" : ""}>
                <span className="steps__tick">{s.done && <Icon name="check" />}</span>
                {s.done ? <span>{s.label}</span> : <Link href={s.href} onClick={() => setGuide(false)}>{s.label}<Icon name="arrow" /></Link>}
              </li>
            ))}
          </ol>
        </Drawer>
      </>}

      <div className="dash__grid">
        <div className="dash__col">
          <Panel id="waiting" title="Needs your answer" href="/incoming" count={waiting.length}>
            {waiting.length === 0 ? (
              <Empty icon="check" text={listings.length ? "Nothing waiting. New requests for your tools land here." : "Requests arrive once you list a tool."}
                cta={listings.length ? undefined : ["/my-listings", "List your first tool"]} />
            ) : (
              <ul className="rows">
                {waiting.slice(0, LIMIT).map((l) => (
                  <li key={l._id} className="ask">
                    <Avatar name={l.borrowerName} />
                    <span className="ask__text"><b>{l.borrowerName}</b><span>{l.toolName} · {dayRange(l.startDate, l.endDate)} · asked {stamp(l.requestedAt)}</span></span>
                    <span className="acts">
                      <button className="primary sm" disabled={busy !== null} onClick={answer(l, "approve")}>Approve</button>
                      <button className="sm" disabled={busy !== null} onClick={answer(l, "decline")}>Decline</button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Your shelf" href="/my-listings" count={listings.length}>
            {listings.length === 0 ? (
              <Empty icon="plus" text="Your shelf is empty. One listed tool is enough to start lending." cta={["/my-listings", "List a tool"]} />
            ) : (
              <ul className="rows">
                {listings.slice(0, LIMIT).map((t) => {
                  const [label, kind] = avail(t);
                  const out = lentOut.find((l) => l.toolId === t._id);
                  return (
                    <li key={t._id} className="ask">
                      <CatIcon cat={t.category} />
                      <span className="ask__text"><b>{t.name}</b><span>{out ? `With ${out.borrowerName} until ${shortDate(out.endDate)}` : `${CATEGORY_LABELS[t.category]} · ${t.condition}`}</span></span>
                      {out && out.endDate < today ? <Status kind="bad">Overdue</Status> : <Status kind={kind}>{label}</Status>}
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>

        <div className="dash__col">
          <Panel title="Coming back" href="/my-requests" count={coming.length}>
            {coming.length === 0 ? (
              <Empty icon="clock" text="No loans out either way. Approved loans show here with their return dates."
                cta={["/tools", "Browse shelves"]} />
            ) : (
              <ul className="due">
                {coming.slice(0, LIMIT).map(({ l, mine }) => {
                  const [label, kind] = loanState(l);
                  const d = new Date(l.endDate + "T00:00:00Z");
                  return (
                    <li key={l._id}>
                      <Link href={mine ? "/my-requests" : "/incoming"}>
                        <span className={`cal__date${l.endDate < today ? " late" : ""}`}><b>{d.getUTCDate()}</b><i>{d.toLocaleString("en", { month: "short", timeZone: "UTC" })}</i></span>
                        <span className="due__text"><b>{l.toolName}</b><span>{mine ? `Back to ${l.ownerName}` : `With ${l.borrowerName}`} · {dueText(l.endDate)}</span></span>
                        <Status kind={kind}>{label}</Status>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          {listings.length > 0 && <Panel title="Which tools get used"><ToolUse tools={listings} loans={incoming} /></Panel>}
          {isAdmin && (
            <Panel title="Automation" href="/admin" count={recent?.failed || undefined}>
              {recent === undefined ? <div className="nothing"><i className="sk" style={{ width: "60%" }} /></div>
                : recent.runs.length === 0 ? <Empty icon="shield" text="Messages and reminders n8n sends show here, delivered or failed." />
                : (
                  <ul className="log">
                    {recent.runs.slice(0, LIMIT).map((p) => (
                      <li key={p.id}>
                        <span className={`ico${p.status === "failed" ? " bad" : ""}`}><Icon name={p.status === "failed" ? "alert" : p.kind === "reminder" ? "clock" : "send"} /></span>
                        <span><b>{LOG[p.kind] ?? p.kind}</b> <span>· {p.status === "failed" ? p.detail : "delivered"}</span></span><When at={p.at} />
                      </li>
                    ))}
                  </ul>
                )}
            </Panel>
          )}

          <Panel title="Activity">
            {activity.length === 0 ? <Empty icon="send" text="Messages and reminders LendLoop sends for your loans show here." />
              : (
                <ul className="log">
                  {activity.map((a, i) => (
                    <li key={i}>
                      <span className={`ico${a.status === "failed" ? " bad" : ""}`}><Icon name={a.kind === "reminder" ? "clock" : a.status === "failed" ? "alert" : "send"} /></span>
                      <span><b>{LOG[a.kind] ?? a.kind}</b> <span>· {a.tool}{a.detail ? `, ${a.detail}` : ""}</span></span>
                      <When at={a.at} />
                    </li>
                  ))}
                </ul>
              )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Tile({ href, icon, tone, n, label, sub }: { href: string; icon: Parameters<typeof Icon>[0]["name"]; tone: string; n: number; label: string; sub: string }) {
  return (
    <Link href={href} className={`tile ${tone}`}>
      <span className="tile__ico"><Icon name={icon} /></span>
      <span className="tile__label">{label}</span>
      <b className="tile__n">{n}</b>
      <span className="tile__sub">{sub}</span>
    </Link>
  );
}

function Panel({ id, title, href, count, of, children }: { id?: string; title: string; href?: string; count?: number; of?: number; children: ReactNode }) {
  return (
    <section className="panel" id={id} aria-label={title}>
      <header className="panel__head">
        <h2>{title}</h2>
        {count !== undefined && <span className="panel__count">{of ? `${count} of ${of}` : count}</span>}
        <span className="spacer" />
        {href && <Link href={href} className="panel__more">View all<Icon name="arrow" /></Link>}
      </header>
      {children}
    </section>
  );
}

function Empty({ icon, text, cta }: { icon: Parameters<typeof Icon>[0]["name"]; text: string; cta?: [string, string] }) {
  return (
    <div className="nothing">
      <span className="nothing__ico"><Icon name={icon} /></span>
      <p>{text}</p>
      {cta && <Link className="btn primary sm" href={cta[0]}>{cta[1]}</Link>}
    </div>
  );
}
