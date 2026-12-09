import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignIn } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";

export const metadata: Metadata = { title: "Sign in · LendLoop" };

// Clerk's sign-in on our own domain (hash routing: one page, no catch-all route); then ?redirect_url= or the dashboard.
// Only a path on this site is followed, never another origin.
export default async function SignInPage({ searchParams }: { searchParams: Promise<{ redirect_url?: string }> }) {
  const asked = (await searchParams).redirect_url;
  const to = asked?.startsWith("/") && !asked.startsWith("//") && !asked.startsWith("/\\") ? asked : "/dashboard";
  // already signed in: Clerk would send them to the dashboard, not where the landing page's find bar was going
  if ((await auth()).userId) redirect(to);
  return (
    <main className="signin">
      <a className="signin__brand" href="/">LendLoop</a>
      <SignIn routing="hash" fallbackRedirectUrl={to} signUpFallbackRedirectUrl={to} />
    </main>
  );
}
