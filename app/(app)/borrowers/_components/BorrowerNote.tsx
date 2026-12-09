import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { NoteField, When } from "@/components/ui";
import { errorMessage } from "@/lib/format";

type SaveState = { kind: "idle" } | { kind: "saving" } | { kind: "saved" } | { kind: "error"; message: string };

/** The owner's private note about a borrower: saved on their Borrowers row, never shown to them. */
export function BorrowerNote({ borrowerId, name, note, at }: { borrowerId: Id<"users">; name: string; note?: string; at?: number }) {
  const save = useMutation(api.borrowers.setNote);
  const [text, setText] = useState(note ?? "");
  const [state, setState] = useState<SaveState>({ kind: "idle" });
  const dirty = text.trim() !== (note ?? "");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ kind: "saving" });
    try { await save({ borrowerId, note: text }); setState({ kind: "saved" }); }
    catch (err) { setState({ kind: "error", message: errorMessage(err) }); }
  }

  return (
    <form className="person__note" onSubmit={submit}>
      <NoteField label={`Your note on ${name}. Only you see it.`} value={text} onChange={(v) => { setText(v); setState({ kind: "idle" }); }}
        placeholder="Returns things clean, prefers mornings…" />
      <div className="acts">
        <small className={state.kind === "error" ? "error" : "muted"}>
          {state.kind === "saved" ? "Saved."
            : state.kind === "saving" ? "Saving…"
            : state.kind === "error" ? state.message
            : at ? <>Last edited <When at={at} /></> : null}
        </small>
        <button disabled={!dirty || state.kind === "saving"}>Save note</button>
      </div>
    </form>
  );
}
