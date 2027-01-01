"use client";
import { useEffect, useRef, useState } from "react";
import { request, RequestError, upload } from "@/lib/client";
import { MAX_RECEIPTS } from "@/lib/options";
import { shrinkPhoto } from "@/lib/shrink";

const photoUrl = (url: string, expenseId: string, id: string) => `${url}/${expenseId}/receipts/${id}`;

function ReceiptIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d="M5 3l2 1.5L9.5 3 12 4.5 14.5 3 17 4.5 19 3v18l-2-1.5-2.5 1.5-2.5-1.5L9.5 21 7 19.5 5 21z" /><path d="M9 9.5h6M9 14h6" />
    </svg>
  );
}

/** In the expense list. Opens the photos full screen. */
export function ReceiptButton({ url, expense, ids }: { url: string; expense: { id: string; description: string }; ids?: string[] }) {
  const [open, setOpen] = useState(false);
  if (!ids?.length) return null;
  return (
    <>
      <button type="button" className="plain receipt-icon" aria-label={`See the receipt for ${expense.description}`} onClick={() => setOpen(true)}>
        <ReceiptIcon />{ids.length > 1 && ids.length}
      </button>
      {open && <Viewer title={expense.description} photos={ids.map((id) => photoUrl(url, expense.id, id))} onClose={() => setOpen(false)} />}
    </>
  );
}

function Viewer({ title, photos, onClose }: { title: string; photos: string[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [at, setAt] = useState(0);
  const [state, setState] = useState<"loading" | "shown" | "failed">("loading");
  const [tries, setTries] = useState(0);
  useEffect(() => dialog.current?.showModal(), []);
  const go = (to: number) => {
    setAt(to);
    setState("loading");
  };
  return (
    <dialog ref={dialog} className="viewer" aria-label={`Receipt for ${title}`} onClose={onClose}>
      <div className="viewer-bar">
        <span>{title}</span>
        <button type="button" onClick={() => dialog.current?.close()}>Close</button>
      </div>
      <div className="viewer-photo">
        {state === "loading" && <p role="status">Opening…</p>}
        {state === "failed" ? (
          <div role="alert">
            <p>The photo couldn’t be opened. Check your signal.</p>
            <button type="button" onClick={() => { setTries(tries + 1); setState("loading"); }}>Try again</button>
          </div>
        ) : (
          // Not next/image, which would make copies that don't need an access check.
          <img key={`${at} ${tries}`} src={photos[at]} alt={`Receipt for ${title}`} hidden={state !== "shown"} onLoad={() => setState("shown")} onError={() => setState("failed")} />
        )}
      </div>
      {photos.length > 1 && (
        <div className="viewer-bar">
          <button type="button" disabled={at === 0} onClick={() => go(at - 1)}>Back</button>
          <span>{at + 1} of {photos.length}</span>
          <button type="button" disabled={at === photos.length - 1} onClick={() => go(at + 1)}>Next</button>
        </div>
      )}
    </dialog>
  );
}

/** The expense itself is already saved, so the usual "Not saved" would be wrong here. */
const reason = (e: unknown) => (e instanceof RequestError && e.status ? e.message : "Check your signal and try again.");

type NewPhoto = { id: string; preview: string; photo: Blob };

/**
 * The photos on the expense form. Nothing is sent until the expense itself is saved, and then "send" gives why it failed,
 * or nothing. What was sent isn't sent again by a second try.
 */
export function useReceipts(url: string, expenseId: string, saved: string[]) {
  const [added, setAdded] = useState<NewPhoto[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const kept = saved.filter((id) => !removed.includes(id));
  const room = MAX_RECEIPTS - kept.length - added.length;

  async function choose(files: File[]) {
    setError(files.length > room ? `An expense can have up to ${MAX_RECEIPTS} photos, so only the first ${room === 1 ? "one was" : `${room} were`} added.` : "");
    setBusy(true);
    for (const file of files.slice(0, room)) {
      try {
        const photo = await shrinkPhoto(file);
        setAdded((a) => [...a, { id: crypto.randomUUID(), preview: URL.createObjectURL(photo), photo }]);
      } catch (e) {
        setError((e as Error).message);
      }
    }
    setBusy(false);
  }

  async function send(): Promise<string> {
    let why = "";
    for (const id of removed) {
      try {
        await request(photoUrl(url, expenseId, id), "DELETE");
        setRemoved((r) => r.filter((x) => x !== id));
      } catch (e) {
        why = reason(e);
      }
    }
    for (const { id, photo, preview } of added) {
      try {
        await upload(photoUrl(url, expenseId, id), photo);
        setAdded((a) => a.filter((x) => x.id !== id));
        URL.revokeObjectURL(preview);
      } catch (e) {
        why = reason(e);
      }
    }
    return why;
  }

  const field = (
    <div className="receipts">
      {kept.length + added.length > 0 && (
        <ul>
          {kept.map((id, i) => (
            <li key={id}>
              <img src={photoUrl(url, expenseId, id)} alt={`Receipt ${i + 1}`} loading="lazy" />
              <button type="button" className="plain danger" aria-label={`Remove receipt ${i + 1}`} onClick={() => setRemoved((r) => [...r, id])}>Remove</button>
            </li>
          ))}
          {added.map(({ id, preview }, i) => (
            <li key={id}>
              <img src={preview} alt={`Receipt ${kept.length + i + 1}`} />
              <button type="button" className="plain danger" aria-label={`Remove receipt ${kept.length + i + 1}`} onClick={() => { URL.revokeObjectURL(preview); setAdded((a) => a.filter((x) => x.id !== id)); }}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      {room > 0 && (
        <label className="button attach">
          <ReceiptIcon />{busy ? "Preparing…" : kept.length + added.length ? "Attach another" : "Attach receipt"}
          <input
            className="unseen"
            type="file"
            accept="image/*"
            multiple
            disabled={busy}
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = ""; // So that the same photo can be chosen again.
              if (files.length) void choose(files);
            }}
          />
        </label>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
  return { field, send, busy, waiting: added.length };
}
