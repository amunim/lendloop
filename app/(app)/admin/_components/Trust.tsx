import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Icon } from "@/components/ui";

/** Give or take the Trusted Lender badge. Shown for a lender and for a listing's lender. */
export function TrustCard({ userId, name, trusted, run }: { userId: Id<"users">; name: string; trusted: boolean; run: (fn: () => Promise<unknown>) => void }) {
  const setTrusted = useMutation(api.users.setTrustedLender);
  return (
    <section className="admin-act">
      <div>
        <h3>{trusted ? `${name} is a Trusted Lender` : "Trusted Lender"}</h3>
        <p className="muted">{trusted ? "Their tools carry the Trusted Lender badge on every shelf."
          : `Give ${name}'s tools the Trusted Lender badge on every shelf, so borrowers know they're reliable.`}</p>
      </div>
      <button className={trusted ? "" : "primary"} onClick={() => run(() => setTrusted({ userId, trusted: !trusted }))}>
        <Icon name="shield" />{trusted ? "Remove trust" : "Mark as Trusted Lender"}
      </button>
    </section>
  );
}
