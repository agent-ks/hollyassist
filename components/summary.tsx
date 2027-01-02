"use client";
import { useEffect, useState } from "react";
import { Sheet } from "@/components/sheet";
import { Choice } from "@/components/ui";
import { track } from "@/lib/analytics";
import { fetchFile, isIphone, request } from "@/lib/client";
import { today } from "@/lib/dates";
import type { Section, Summary } from "@/lib/summary";

/** Opens the trip summary on the screen, where it can be sent as a PDF through any app. */
export function TripSummary({ tripId }: { tripId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="wide" onClick={() => setOpen(true)}>Trip summary and PDF</button>
      {open && <Panel tripId={tripId} onClose={() => setOpen(false)} />}
    </>
  );
}

function Panel({ tripId, onClose }: { tripId: string; onClose: () => void }) {
  // For everyone first, so that a family's private costs are never sent to a group by accident.
  const [own, setOwn] = useState(false);
  return (
    <Sheet title="Trip summary" onClose={onClose}>
      <Choice label="Which copy" options={[[false, "Everyone"], [true, "My family"]]} value={own} onChange={setOwn} />
      <p className="quiet">{own ? "Includes your family’s private costs, so send it only to your own family." : "Has no family’s personal expenses, so it is safe to send to the group."}</p>
      <Copy key={String(own)} url={`/api/trips/${tripId}/summary?on=${today()}&for=${own ? "family" : "everyone"}`} />
    </Sheet>
  );
}

function Copy({ url }: { url: string }) {
  const [loaded, setLoaded] = useState<{ summary: Summary; pdf: File } | null>(null);
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let current = true;
    // The PDF is fetched before it is asked for, because phones open the share menu only straight after a tap.
    Promise.all([request<Summary>(url), fetchFile(`${url}&as=pdf`)]).then(
      ([summary, pdf]) => current && setLoaded({ summary, pdf }),
      (e: Error) => current && setError(e.message),
    );
    return () => void (current = false);
  }, [url, tries]);

  if (error) {
    return (
      <>
        <p className="error" role="alert">{error}</p>
        <button type="button" className="wide" onClick={() => { setError(""); setTries(tries + 1); }}>Try again</button>
      </>
    );
  }
  if (!loaded) return <p role="status">Preparing…</p>;
  const { summary, pdf } = loaded;
  const canSend = !!navigator.canShare?.({ files: [pdf] });
  return (
    <>
      {canSend && <button type="button" className="main" onClick={() => send(pdf)}>Send PDF</button>}
      {/* An iPhone app on the home screen has no downloads. Its share menu has "Save to Files" instead. */}
      {!(canSend && isIphone()) && <button type="button" className={canSend ? "wide" : "main"} onClick={() => save(pdf)}>Save PDF</button>}
      <article className="trip-summary" aria-label={summary.title}>
        <h3>{summary.title}</h3>
        {summary.intro.map((line) => <p className="quiet" key={line}>{line}</p>)}
        {summary.warning && <p className="not-final">{summary.warning}</p>}
        {summary.sections.map((section) => <Part key={section.title} {...section} />)}
      </article>
    </>
  );
}

const Part = ({ title, note, rows }: Section) => (
  <section aria-label={title}>
    <h4>{title}</h4>
    {note && <p className="quiet">{note}</p>}
    {rows.map(({ text, amount, under = [] }, i) => (
      <div className="part-row" key={i}>
        <p className="line-item"><span>{text}</span>{amount && <b>{amount}</b>}</p>
        {under.map((line) => <p className="quiet" key={line}>{line}</p>)}
      </div>
    ))}
  </section>
);

async function send(file: File) {
  try {
    await navigator.share({ files: [file] });
    track("trip_summary_downloaded");
  } catch (e) {
    if ((e as Error).name !== "AbortError") save(file); // Closing the menu without choosing isn't a failure.
  }
}

function save(file: File) {
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement("a"), { href: url, download: file.name });
  document.body.append(link);
  link.click();
  link.remove();
  track("trip_summary_downloaded");
  // Some phones read the file only after a moment.
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
