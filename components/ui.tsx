"use client";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import type { RequestError } from "@/lib/client";
import { MAX_NAME, MAX_PEOPLE } from "@/lib/options";

const TABS = [
  ["", "Trip"],
  ["/checklist", "Checklist"],
  ["/expenses", "Expenses"],
  ["/reports", "Reports"],
] as const;

/** Moves between the parts of one trip. */
export function TripTabs({ tripId, current }: { tripId: string; current: (typeof TABS)[number][1] }) {
  return (
    <nav className="tabs" aria-label="Trip">
      {TABS.map(([path, label]) => (
        <Link key={path} href={`/trip/${tripId}${path}`} aria-current={label === current ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}

/** Shown on every tab of a trip that is read only. */
/** A role belongs to one trip, never to the account. */
export const Role = ({ organiser }: { organiser: boolean }) => <b className="tag">{organiser ? "Organiser" : "Member"}</b>;

export function Completed() {
  return <p className="notice" role="status">This trip is complete, so nothing can be changed. The organiser can reopen it.</p>;
}

/** "brand" shows the logo, which leads to the website, for people who aren't logged in. */
export function Page({ title, back, brand, children }: { title: string; back?: boolean; brand?: boolean; children: ReactNode }) {
  return (
    <main>
      {back && <Link className="back" href="/trips">‹ My trips</Link>}
      {/* Plain link: the website is a separate page with its own styles. */}
      {brand && <a className="brand" href="/" aria-label="Hollyassist website"><img src="/icon.svg" alt="" width={44} height={44} /></a>}
      <h1>{title}</h1>
      {children}
    </main>
  );
}

/** Shown before the first load has worked. */
export function Waiting({ error, retry }: { error: RequestError | null; retry: () => void }) {
  if (!error) return <main><p className="quiet" role="status">Loading…</p></main>;
  return (
    <main>
      <h1>{error.status === 404 ? "Can’t open this" : "Can’t load"}</h1>
      <p>{error.message}</p>
      {error.status !== 404 && <button className="main" onClick={retry}>Try again</button>}
      <p><Link className="tap-link" href="/trips">Go to my trips</Link></p>
    </main>
  );
}

/** Shown when a refresh fails but there is earlier data on screen. */
export function Stale({ error }: { error: RequestError | null }) {
  return error && <p className="notice" role="status">{error.message} Showing the last update.</p>;
}

export function TextField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  autoComplete?: string;
  autoCapitalize?: string;
  autoCorrect?: string;
  spellCheck?: boolean;
  placeholder?: string;
  maxLength?: number;
  optional?: boolean;
}) {
  return (
    <label className="field">
      <span>{props.label}</span>
      <input
        type="text"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        maxLength={props.maxLength ?? MAX_NAME}
        placeholder={props.placeholder}
        autoFocus={props.autoFocus}
        autoComplete={props.autoComplete ?? "off"}
        autoCapitalize={props.autoCapitalize ?? "words"}
        autoCorrect={props.autoCorrect}
        spellCheck={props.spellCheck}
        enterKeyHint="done"
        required={!props.optional}
      />
    </label>
  );
}

export function DateFields(props: { start: string; end: string; onChange: (start: string, end: string) => void }) {
  const { start, end, onChange } = props;
  return (
    <div className="pair">
      <label className="field">
        <span>Start</span>
        <input
          type="date"
          required
          value={start}
          onChange={(e) => {
            const next = e.target.value;
            // Moves the end along, so the end picker opens near the right month.
            onChange(next, !end || end < next ? next : end);
          }}
        />
      </label>
      <label className="field">
        <span>End</span>
        <input type="date" required min={start} value={end} onChange={(e) => onChange(start, e.target.value)} />
      </label>
    </div>
  );
}

function Stepper(props: { label: string; value: number; min: number; onChange: (value: number) => void }) {
  const { label, value, min, onChange } = props;
  return (
    <div className="stepper" role="group" aria-label={label}>
      <span>{label}</span>
      <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
      <output>{value}</output>
      <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= MAX_PEOPLE} onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}

export type Headcount = { adults: number; children: number };

export function Steppers({ value, onChange }: { value: Headcount; onChange: (value: Headcount) => void }) {
  return (
    <>
      <Stepper label="Adults" value={value.adults} min={1} onChange={(adults) => onChange({ ...value, adults })} />
      <Stepper label="Children" value={value.children} min={0} onChange={(children) => onChange({ ...value, children })} />
    </>
  );
}

/** Defaults as one short line (F2). Tapping it shows the controls. */
export function Defaults({ summary, children }: { summary: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  if (open) return <div className="defaults-open">{children}</div>;
  return (
    <button type="button" className="defaults" onClick={() => setOpen(true)}>
      <span>{summary}</span>
      <b>Change</b>
    </button>
  );
}

export function FamilyPicker(props: {
  families: { id: string; name: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <fieldset>
      <legend>Your family</legend>
      <div className="choices">
        {props.families.map((f) => (
          <button key={f.id} type="button" aria-pressed={f.id === props.value} onClick={() => props.onChange(f.id)}>
            {f.name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** A row of buttons where one is chosen. */
export function AmountField(props: { label: string; value: string; onChange: (value: string) => void; autoFocus?: boolean }) {
  return (
    <label className="field">
      <span>{props.label}</span>
      <input
        className="amount"
        type="text"
        inputMode="decimal"
        placeholder="0.00"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        autoFocus={props.autoFocus}
        autoComplete="off"
        maxLength={16}
        required
      />
    </label>
  );
}

export function Choice<T extends string | boolean>(props: {
  label: string;
  options: [T, string][];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="choice" role="group" aria-label={props.label}>
      {props.options.map(([value, text]) => (
        <button key={String(value)} type="button" aria-pressed={value === props.value} onClick={() => props.onChange(value)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export function Switch(props: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={props.value} onChange={(e) => props.onChange(e.target.checked)} />
      <span>{props.label}</span>
    </label>
  );
}

export function Form(props: {
  button: string;
  saving: boolean;
  error: string;
  disabled?: boolean;
  /** For something that can't be undone. */
  danger?: boolean;
  /** Shown on the button meanwhile. */
  busy?: string;
  onSave: () => void;
  onCancel?: () => void;
  children: ReactNode;
}) {
  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        props.onSave();
      }}
    >
      {props.children}
      {props.error && <p className="error" role="alert">{props.error}</p>}
      <button className={props.danger ? "main danger" : "main"} disabled={props.saving || props.disabled}>{props.saving ? (props.busy ?? "Saving…") : props.button}</button>
      {props.onCancel && <button type="button" className="plain" onClick={props.onCancel}>Cancel</button>}
    </form>
  );
}

export const copyText = (text: string) =>
  navigator.clipboard.writeText(text).then(() => true, () => false);

/** Sends a message through the phone's share menu, or copies it where there isn't one. */
export function ShareMessage({ label, message }: { label: string; message: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  async function send() {
    if ("share" in navigator) {
      try {
        return await navigator.share({ text: message });
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    setCopied(await copyText(message));
  }
  return (
    <>
      <button type="button" className="wide" onClick={send}>{label}</button>
      <p className="quiet" role="status">
        {copied === true && "Copied. Paste it into a message."}
        {copied === false && "Couldn’t copy. Press and hold the text below to copy it."}
      </p>
      {copied === false && <p className="card notes">{message}</p>}
    </>
  );
}

/** A link with a copy button and, on phones that have one, the share menu. */
export function ShareLink({ path, message, label, onShared }: { path: string; message: string; label: string; onShared?: () => void }) {
  const [status, setStatus] = useState("");
  const url = window.location.origin + path;

  async function copy() {
    const copied = await copyText(url);
    setStatus(copied ? "Copied" : "Couldn’t copy. Press and hold the link to copy it.");
    if (copied) onShared?.();
  }
  async function share() {
    try {
      await navigator.share({ text: message, url });
      onShared?.();
    } catch (e) {
      if ((e as Error).name !== "AbortError") await copy();
    }
  }
  return (
    <div className="share">
      <input type="text" readOnly aria-label={label} value={url} onFocus={(e) => e.target.select()} />
      <div className="row">
        <button type="button" onClick={copy}>Copy link</button>
        {"share" in navigator && <button type="button" onClick={share}>Send</button>}
      </div>
      <p className="quiet" role="status">{status}</p>
    </div>
  );
}
