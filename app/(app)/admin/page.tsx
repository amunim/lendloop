"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import Loading from "../loading";
import { AdminTabs, type AdminView } from "./_components/AdminTabs";
import { LoansTab } from "./_components/LoansTab";
import { LendersTab } from "./_components/LendersTab";
import { ListingsTab } from "./_components/ListingsTab";
import { AutomationTab } from "./_components/AutomationTab";

const VIEWS = { loans: LoansTab, lenders: LendersTab, listings: ListingsTab, automation: AutomationTab };

// Admin: every loan, lender, listing and automation problem. The server checks the role on every query and mutation;
// this page only hides itself from non-admins. Only the open tab reads, one page at a time.
export default function Admin() {
  const me = useQuery(api.users.me);
  const isAdmin = me?.role === "admin";
  const recent = useQuery(api.automation.recent, isAdmin ? {} : "skip");
  const [view, setView] = useState<AdminView>("loans");

  if (me === undefined) return <Loading />;
  if (!isAdmin) return <p className="state error">Admins only.</p>;

  const View = VIEWS[view];
  return <View key={view} tabs={<AdminTabs view={view} onChange={setView} failed={recent?.failed} />} />;
}
