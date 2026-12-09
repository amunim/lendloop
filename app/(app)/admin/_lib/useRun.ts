import { useState } from "react";
import { errorMessage } from "@/lib/format";

/** Runs a mutation and keeps its error message for the drawer to show. */
export function useRun() {
  const [error, setError] = useState("");
  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    try { await fn(); } catch (e) { setError(errorMessage(e)); }
  };
  return { error, run };
}
