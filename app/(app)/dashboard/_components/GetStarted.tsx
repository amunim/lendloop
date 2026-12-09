import Link from "next/link";
import { useState } from "react";
import { Drawer, DrawerHead, Icon } from "@/components/ui";

type Step = { done: boolean; label: string; href: string };

/** A floating pill with a progress ring that opens the checklist as a bottom sheet. Gone once every step is done. */
export function GetStarted({ steps }: { steps: Step[] }) {
  const [open, setOpen] = useState(false);
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;
  return <>
    <button type="button" className="guide" onClick={() => setOpen(true)} style={{ "--p": done / steps.length } as React.CSSProperties}>
      <span className="guide__ring" aria-hidden="true" />Get started<b>{done}/{steps.length}</b>
    </button>
    <Drawer sheet open={open} onClose={() => setOpen(false)} label="Get started">
      <DrawerHead icon={<span className="nothing__ico"><Icon name="check" /></span>} title="Get started"
        sub={`${done} of ${steps.length} done. Three steps and you're lending.`} onClose={() => setOpen(false)} />
      <ol className="steps">
        {steps.map((s) => (
          <li key={s.label} className={s.done ? "done" : ""}>
            <span className="steps__tick">{s.done && <Icon name="check" />}</span>
            {s.done ? <span>{s.label}</span> : <Link href={s.href} onClick={() => setOpen(false)}>{s.label}<Icon name="arrow" /></Link>}
          </li>
        ))}
      </ol>
    </Drawer>
  </>;
}
