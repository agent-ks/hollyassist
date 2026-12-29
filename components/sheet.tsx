"use client";
import { useEffect, useRef, type ReactNode } from "react";

/** A panel that slides over the screen. Closes with its button, Escape, or a tap outside. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog ref={dialog} aria-label={title} onClose={onClose} onClick={(e) => e.target === dialog.current && dialog.current.close()}>
      <div className="sheet">
        <div className="card-head">
          <h2>{title}</h2>
          <button type="button" className="plain" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
