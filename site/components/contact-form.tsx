"use client";
import { useEffect, useState } from "react";
import { request, useSave } from "@/lib/client";
import { CONTACT_TOPICS, MAX_MESSAGE } from "@/lib/options";
import { Icon } from "./icons";

const EMPTY = { name: "", email: "", topic: CONTACT_TOPICS[0], message: "", website: "" };

export function ContactForm() {
  const [form, setForm] = useState(EMPTY);
  const [sent, setSent] = useState(false);
  const { saving, error, save } = useSave();
  const set = (change: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...change }));
  useEffect(() => {
    if (new URLSearchParams(location.search).get("topic") === "pro") set({ topic: "Hollyassist Pro", message: "Please tell me when Hollyassist Pro is ready." });
  }, []);

  if (sent) {
    return (
      <div className="contact-form sent" role="status" ref={(card) => card?.scrollIntoView({ block: "center" })}>
        <Icon name="done" />
        <h2>Thanks, {form.name}. Your message is on its way.</h2>
        <p>We’ll reply to {form.email}. If you don’t see an answer, look in your junk folder.</p>
        <button type="button" className="button wide light" onClick={() => { setForm(EMPTY); setSent(false); }}>Send another</button>
      </div>
    );
  }
  return (
    <form
      className="contact-form"
      onSubmit={(e) => {
        e.preventDefault();
        void save(async () => {
          await request("/api/contact", "POST", form);
          setSent(true);
        });
      }}
    >
      <div className="pair">
        <label>Your name<input type="text" autoComplete="name" maxLength={60} required value={form.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <label>Your email address<input type="email" autoComplete="email" maxLength={254} required value={form.email} onChange={(e) => set({ email: e.target.value })} /></label>
      </div>
      <label>What’s it about?<select value={form.topic} onChange={(e) => set({ topic: e.target.value })}>{CONTACT_TOPICS.map((t) => <option key={t}>{t}</option>)}</select></label>
      <label>Your message<textarea rows={6} minLength={10} maxLength={MAX_MESSAGE} required value={form.message} onChange={(e) => set({ message: e.target.value })} /></label>
      {/* Out of sight, to catch programs that fill in every box. */}
      <label className="trap" aria-hidden="true">Website<input type="text" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => set({ website: e.target.value })} /></label>
      {error && <p className="problem" role="alert">{error}</p>}
      <button className="button wide" disabled={saving}>{saving ? "Sending…" : "Send message"}</button>
      <p className="fine">We use your details only to answer you. See the <a href="/privacy">privacy policy</a>.</p>
    </form>
  );
}
