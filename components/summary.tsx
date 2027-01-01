"use client";
import { fetchFile, isIphone, useSave } from "@/lib/client";
import { today } from "@/lib/dates";

/** The member's own family's copy of the trip summary, as a PDF. */
export function DownloadSummary({ tripId }: { tripId: string }) {
  const { saving, error, save } = useSave();
  return (
    <>
      <button type="button" className="wide" disabled={saving} onClick={() => save(async () => keep(await fetchFile(`/api/trips/${tripId}/summary?on=${today()}`)))}>
        {saving ? "Preparing…" : "Download summary"}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
      <p className="quiet">A PDF of the trip, with your family’s own costs at the end.</p>
    </>
  );
}

async function keep(file: File) {
  // An iPhone app on the home screen has no downloads, so its share menu is used: save to Files, print or send.
  if (isIphone() && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // Closed without choosing.
    }
  }
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement("a"), { href: url, download: file.name });
  document.body.append(link);
  link.click();
  link.remove();
  // Some phones read the file only after a moment.
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
