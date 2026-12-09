"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { UserButton } from "@clerk/nextjs";
import { useMutation, useQuery } from "convex/react";
import Notifications from "@/components/Notifications";
import { api } from "@/convex/_generated/api";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/format";
import { Icon, Logo, Status, Avatar } from "@/components/ui";
import { useDemo } from "@/components/demo";

// Clerk's menu at the app's scale: 12-13px text, tight spacing, evergreen accents.
const USER_MENU = {
  variables: { colorPrimary: "#0e4f3a", colorForeground: "#14211c", fontFamily: "var(--font-onest), system-ui, sans-serif", fontSize: "0.75rem", spacing: "0.75rem", borderRadius: "0.5rem" },
  elements: {
    userButtonAvatarBox: { width: 28, height: 28 },
    userButtonPopoverCard: { width: 240, boxShadow: "0 1px 1px rgb(0 0 0 / .05), 0 12px 24px -8px rgb(0 0 0 / .18)" },
  },
};

// The sidebar of views and shelves, the signed-in neighbour at its foot, the page beside it on a raised sheet.
export default function Nav({ children }: { children: React.ReactNode }) {
  const demo = useDemo();
  const live = !demo;
  // the demo shows the Overview as the open view
  const pathname = usePathname();
  const path = demo ? "/dashboard" : pathname;
  const liveMe = useQuery(api.users.me, live ? {} : "skip");
  const liveCounts = useQuery(api.users.counts, live ? {} : "skip");
  const liveFeed = useQuery(api.automation.feed, live ? {} : "skip");
  const markSeen = useMutation(api.users.markNotificationsSeen);
  const me = demo?.me ?? liveMe;
  const counts = demo ? {
    waiting: demo.incoming.filter((l) => l.status === "requested").length,
    listings: demo.listings.length,
    borrowing: demo.mine.filter((x) => x.status === "requested" || x.status === "approved").length,
  } : liveCounts;
  const waiting = counts?.waiting || undefined;

  const links = [
    ["/dashboard", "Overview", "grid", undefined],
    ["/incoming", "Incoming requests", "inbox", waiting],
    ["/my-listings", "My listings", "list", counts?.listings || undefined],
    ["/borrowers", "Borrowers", "people", undefined],
    ["/my-requests", "My requests", "clock", counts?.borrowing || undefined],
    ["/tools", "Browse", "search", undefined],
    ...(me?.role === "admin" ? [["/admin", "Admin", "shield", undefined] as const] : []),
  ] as const;

  return (
    <div className="shell">
      <nav className="side" aria-label="Views">
        <Link href="/dashboard" className="logo"><Logo /><span>LendLoop</span></Link>
        {links.map(([href, label, icon, count]) => (
          <Link key={href} href={href} className={path.startsWith(href) ? "on" : ""} aria-current={path.startsWith(href) ? "page" : undefined}>
            <Icon name={icon} />{label}{count !== undefined && <em className={href === "/incoming" ? "hot" : ""}>{count}</em>}
            {href === "/tools" && <em className="new">New items</em>} {/* always: a new neighbour's dashboard is empty, Browse is where to start */}
          </Link>
        ))}
        <div className="label">Shelves</div>
        <Suspense><Shelves on={path === "/tools"} /></Suspense>
        <Notifications feed={demo?.feed ?? liveFeed} onSeen={demo ? undefined : () => void markSeen()} />
        <div className="me">
          {me ? <>
            {demo ? <Avatar name={me.name} /> : <UserButton appearance={USER_MENU} />}
            <span className="me__text"><b>{me.name}</b><small>{me.role === "admin" ? <Status kind="accent">Admin</Status> : "Neighbour"}</small></span>
          </> : <>
            <i className="sk av" /><span className="sk-stack me__text"><i className="sk" style={{ width: 80 }} /><i className="sk" style={{ width: 48 }} /></span>
          </>}
        </div>
      </nav>
      <main>{children}</main>
    </div>
  );
}

function Shelves({ on }: { on: boolean }) {
  const cat = useSearchParams().get("category");
  return CATEGORIES.map((c) => (
    <Link key={c} href={`/tools?category=${c}`} className={`shelf${on && cat === c ? " on" : ""}`}>
      <span className="hash">#</span>{CATEGORY_LABELS[c]}
    </Link>
  ));
}
