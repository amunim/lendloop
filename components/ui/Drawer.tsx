"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./Icon";

export function Drawer({ open, onClose, label, modal, sheet, children }: { open: boolean; onClose: () => void; label: string; modal?: boolean; sheet?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (open && d && !d.open) d.showModal();
    if (!open && d?.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`drawer${modal ? " modal" : ""}${sheet ? " sheet" : ""}`} aria-label={label} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      {open && <div className="drawer__body">{children}</div>}
    </dialog>
  );
}
export const DrawerHead = ({ icon, title, sub, side, onClose }: { icon: ReactNode; title: string; sub: ReactNode; side?: ReactNode; onClose: () => void }) => (
  <header className="drawer__head">
    {icon}
    <div className="drawer__title"><h2>{title}</h2><p>{sub}</p></div>
    {side}
    <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
  </header>
);

export type Ask = { title: string; body: string; action: string; run: () => void };
export function Confirm({ ask, onClose }: { ask: Ask | null; onClose: () => void }) {
  return (
    <Drawer modal open={!!ask} onClose={onClose} label={ask?.title ?? "Confirm"}>
      {ask && <>
        <DrawerHead icon={<span className="cat lg" data-page="trash"><Icon name="trash" /></span>} title={ask.title} sub={ask.body} onClose={onClose} />
        <footer className="drawer__foot"><span className="spacer" /><button onClick={onClose}>Cancel</button>
          <button className="primary danger" onClick={() => { ask.run(); onClose(); }}>{ask.action}</button></footer>
      </>}
    </Drawer>
  );
}
