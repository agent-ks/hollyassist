"use client";
import { useState, type ReactNode } from "react";
import { Form, Waiting } from "@/components/ui";
import { request, useLive, useSave } from "@/lib/client";

/** Loads a super admin page, asking for the passcode when it is needed. */
export function SuperPage<T>({ url, children }: { url: string; children: (data: T, signOut: () => void) => ReactNode }) {
  const { data, error, refresh } = useLive<T>(url);
  const signOut = () => {
    void request("/api/super/session", "DELETE").finally(refresh);
  };
  if (error?.status === 401) return <Passcode onDone={refresh} />;
  if (!data || error?.status === 503) return <Waiting error={error} retry={refresh} />;
  return children(data, signOut);
}

function Passcode({ onDone }: { onDone: () => Promise<void> }) {
  const [passcode, setPasscode] = useState("");
  const { saving, error, save } = useSave();
  return (
    <main>
      <h1>Super admin</h1>
      <Form
        button="Open"
        saving={saving}
        error={error}
        onSave={() =>
          save(async () => {
            await request("/api/super/session", "POST", { passcode });
            await onDone();
          })
        }
      >
        <label className="field">
          <span>Passcode</span>
          <input type="password" value={passcode} onChange={(e) => setPasscode(e.target.value)} autoComplete="current-password" autoFocus required />
        </label>
      </Form>
    </main>
  );
}
