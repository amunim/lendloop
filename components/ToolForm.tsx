"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { CatIcon, Icon, Select } from "@/components/ui";
import { CATEGORIES, CATEGORY_LABELS, CONDITIONS, errorMessage } from "@/lib/format";

type Cat = "power-tools" | "hand-tools" | "garden" | "kitchen" | "camping" | "cleaning" | "other";
type Cond = (typeof CONDITIONS)[number];
type Initial = { _id: Id<"tools">; name: string; category: Cat; condition: Cond; description: string };

export default function ToolForm({ initial, onDone, onError }: { initial?: Initial; onDone?: () => void; onError?: (message: string) => void }) {
  const create = useMutation(api.tools.create);
  // Edits show at once in every list of tools on this page; Convex rolls them back if the server refuses.
  const update = useMutation(api.tools.update).withOptimisticUpdate((store, { toolId, ...fields }) => {
    const patch = { ...fields, name: fields.name.trim(), description: fields.description.trim() };
    const mine = store.getQuery(api.tools.myListings, {});
    if (mine) store.setQuery(api.tools.myListings, {}, mine.map((t) => (t._id === toolId ? { ...t, ...patch } : t)));
    for (const { args, value } of store.getAllQueries(api.tools.mine))
      if (value) store.setQuery(api.tools.mine, args, { ...value, page: value.page.map((t) => (t._id === toolId ? { ...t, ...patch } : t)) });
  });
  const [name, setName] = useState(initial?.name ?? "");
  const [category, setCategory] = useState<Cat>(initial?.category ?? "power-tools");
  const [condition, setCondition] = useState<Cond>(initial?.condition ?? "good");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (initial) {
      // No waiting: the optimistic update has already changed what is on screen.
      update({ toolId: initial._id, name, category, condition, description }).catch((err) => onError?.(errorMessage(err)));
      onDone?.();
      return;
    }
    setBusy(true);
    try {
      await create({ name, category, condition, description });
      setName(""); setDescription("");
      onDone?.();
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="tool-form">
      <div className="form">
        <label className="full">Name
          <span className="field"><CatIcon cat={category} /><input value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} placeholder="Cordless drill" /></span></label>
        <label>Shelf
          <Select label="Shelf" value={category} onChange={setCategory}
            options={CATEGORIES.map((c) => ({ value: c as Cat, label: CATEGORY_LABELS[c], icon: <CatIcon cat={c as Cat} /> }))} /></label>
        <label>Condition
          <Select label="Condition" value={condition} onChange={setCondition}
            options={CONDITIONS.map((c) => ({ value: c as Cond, label: c[0].toUpperCase() + c.slice(1), icon: <span className="field__ico"><Icon name="shield" /></span> }))} /></label>
        <label className="full">Short description
          <span className="field top"><span className="field__ico"><Icon name="list" /></span>
            <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} required maxLength={500} /></span></label>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="acts form__acts">
        {onDone && initial && <button type="button" onClick={onDone}>Cancel</button>}
        <button className="primary" disabled={busy}>{initial ? <><Icon name="check" />Save changes</> : <><Icon name="plus" />List tool</>}</button>
      </div>
    </form>
  );
}
