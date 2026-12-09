"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useConvexAuth, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import Nav from "@/components/Nav";
import Loading from "./loading";
import DashboardLoading from "./dashboard/loading";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const store = useMutation(api.users.store);
  const path = usePathname();
  const [ready, setReady] = useState(false);

  // Create/refresh our own user row (role, trusted flag) after Clerk sign-in.
  useEffect(() => {
    if (!isAuthenticated) return;
    store().then(() => setReady(true)).catch(() => setReady(false));
  }, [isAuthenticated, store]);

  // The sidebar is always there; only the page waits for sign-in, as its own skeleton.
  const page = ready ? children
    : isLoading || isAuthenticated ? (path.startsWith("/dashboard") ? <DashboardLoading /> : <Loading />)
    : <p className="state">Signing you in… If this persists, check the Clerk “convex” JWT template (see README).</p>;
  return <Nav>{page}</Nav>;
}
