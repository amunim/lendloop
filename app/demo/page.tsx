import type { Metadata } from "next";
import Nav from "@/components/Nav";
import Dashboard from "../(app)/dashboard/page";
import { DemoProvider } from "@/components/demo";

export const metadata: Metadata = {
  title: "Demo · LendLoop",
  description: "The LendLoop dashboard with sample loans: bookings, requests waiting for an answer and tools coming back.",
};

// The real dashboard and sidebar on sample data. Every link and button leads into the app, which asks to sign in.
export default function DemoPage() {
  return (
    <DemoProvider>
      <Nav><Dashboard /></Nav>
      <a className="demo-pill" href="/sign-in"><span>Sample data</span>Sign in to lend or borrow</a>
    </DemoProvider>
  );
}
