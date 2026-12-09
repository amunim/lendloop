"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import Loading from "@/app/(app)/loading";
import { FindBar, PageIcon, Select, useServerPage } from "@/components/ui";
import { todayUtc } from "@/convex/lib/dates";
import { history } from "./_lib/history";
import { BorrowerList } from "./_components/BorrowerList";
import { BorrowerDetail } from "./_components/BorrowerDetail";

// Everyone who has borrowed from me: a list on the left, one person's record on the right.
export default function Borrowers() {
  const [picked, setPicked] = useState<Id<"users"> | null>(null);
  const [q, setQ] = useState("");
  const [standing, setStanding] = useState("");
  // Convex pages the owner's borrowers (one row per person, standing kept up to date by every loan write).
  const filter = standing === "waiting" ? { waiting: true } : { standing: standing || undefined };
  const { data, pager } = useServerPage(api.borrowers.list, { q: q || undefined, ...filter }, 10);
  const people = data?.page ?? [];
  const person = people.find((b) => b.borrowerId === picked) ?? people[0];
  const loans = useQuery(api.borrowers.detail, person ? { borrowerId: person.borrowerId } : "skip");
  if (data === undefined) return <Loading />;

  const filtered = !!(q || standing);
  const standingOptions = [
    { value: "", label: "Anyone" },
    ...(data.waiting || standing === "waiting" ? [{ value: "waiting", label: `Waiting for your answer (${data.waiting})` }] : []),
    ...data.standings.map((x) => ({ value: x, label: x })),
  ];
  const clear = () => { setQ(""); setStanding(""); };

  return (
    <div className="table">
      <div className="head">
        <PageIcon name="people" />
        <div><h1>Borrowers</h1><p>Everyone who has borrowed from you, and how it went. {data.total !== null && <span className="count">{data.total} {filtered ? "match" : "people"}</span>}</p></div>
      </div>
      {!person && !filtered ? <p className="empty">No one has borrowed from you yet.</p> : <>
        <FindBar q={q} onQ={setQ} label="Borrower" placeholder="Name…" onClear={filtered ? clear : undefined}>
          <label className="find__seg"><small>Standing</small><Select label="Standing" value={standing} options={standingOptions} onChange={setStanding} /></label>
        </FindBar>
        {!person ? <p className="empty">Nobody matches.</p> : (
          <div className="people">
            <BorrowerList people={people} selected={person.borrowerId} onPick={setPicked} />
            <BorrowerDetail person={person} rows={history(loans ?? [], todayUtc())} />
          </div>
        )}
        {pager}
      </>}
    </div>
  );
}
