"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { analyticsChoice, analyticsOn, CHOICE_CHANGED, chooseAnalytics } from "@/lib/analytics";

const OPEN = "hollyassist-analytics-settings";

/**
 * Asks once whether analytics may run (P3-R8). In both layouts, each with its own styles for "consent". It never covers the
 * end of a page and never takes the focus, unless somebody opened it themselves.
 */
export function Consent() {
  const path = usePathname();
  const bar = useRef<HTMLElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState("");

  useEffect(() => {
    if (!analyticsOn()) return;
    const check = () => setOpen(analyticsChoice() === null);
    const show = () => {
      opener.current = document.activeElement as HTMLElement | null;
      setSaid("");
      setOpen(true);
      requestAnimationFrame(() => bar.current?.focus());
    };
    check();
    window.addEventListener(OPEN, show);
    window.addEventListener(CHOICE_CHANGED, check);
    window.addEventListener("storage", check);
    return () => {
      window.removeEventListener(OPEN, show);
      window.removeEventListener(CHOICE_CHANGED, check);
      window.removeEventListener("storage", check);
    };
  }, []);

  // Room below the page, so that the bar never hides the last thing on it or whatever has the focus.
  const shown = open && !path.startsWith("/super");
  useEffect(() => {
    if (!shown || !bar.current) return;
    const { body, documentElement: page } = document;
    const size = new ResizeObserver(([entry]) => {
      const height = `${Math.ceil(entry.target.getBoundingClientRect().height)}px`;
      body.style.paddingBottom = height;
      page.style.scrollPaddingBottom = height;
    });
    size.observe(bar.current);
    return () => {
      size.disconnect();
      body.style.paddingBottom = "";
      page.style.scrollPaddingBottom = "";
    };
  }, [shown]);

  const choose = (choice: "yes" | "no") => {
    chooseAnalytics(choice);
    setOpen(false);
    setSaid(choice === "yes" ? "Analytics is on." : "Analytics is off.");
    opener.current?.focus();
    opener.current = null;
  };
  const now = shown ? analyticsChoice() : null;

  return (
    <>
      <p className="consent-said" role="status">{said}</p>
      {shown && (
        <section className="consent" aria-label="Analytics" ref={bar} tabIndex={-1}>
          <div>
            <div>
              <p>
                We use analytics to see how the app is used and improve it. We never send your expenses, names or trip details.{" "}
                <a href="/privacy">Privacy</a>
              </p>
              {now && <p><b>On this device, analytics is {now === "yes" ? "on" : "off"}.</b></p>}
            </div>
            <div className="consent-answers">
              <button type="button" className="button" onClick={() => choose("no")}>No thanks</button>
              <button type="button" className="button" onClick={() => choose("yes")}>Accept</button>
            </div>
          </div>
        </section>
      )}
    </>
  );
}

/** Opens the bar again, to change the answer. Left out where analytics isn't set up. */
export const AnalyticsSettings = ({ className }: { className?: string }) =>
  analyticsOn() ? <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN))}>Analytics settings</button> : null;
