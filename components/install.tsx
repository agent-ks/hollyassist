"use client";
import { useEffect, useState } from "react";
import { Sheet } from "@/components/sheet";

type InstallPrompt = Event & { prompt: () => Promise<void> };
declare global {
  interface Window {
    installPrompt?: InstallPrompt | null;
  }
}

type Way = "prompt" | "iphone" | "android" | null;

/** Null when it is already on the home screen, or on a computer that can't add it. */
function wayToInstall(): Way {
  const installed =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as { standalone?: boolean }).standalone ||
    (window as { installed?: boolean }).installed;
  if (installed) return null;
  if (window.installPrompt) return "prompt";
  // An iPad says it is a Mac, but Macs have no touch screen.
  if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return "iphone";
  return /Android/.test(navigator.userAgent) ? "android" : null;
}

export function InstallButton() {
  const [way, setWay] = useState<Way>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const update = () => setWay(wayToInstall());
    update();
    window.addEventListener("installchange", update);
    return () => window.removeEventListener("installchange", update);
  }, []);

  if (!way) return null;
  const add = () => {
    const prompt = window.installPrompt;
    if (!prompt) return setOpen(true);
    // Each one works once. Afterwards the button shows the steps instead.
    window.installPrompt = null;
    prompt.prompt().catch(() => setOpen(true));
    setWay(wayToInstall());
  };
  return (
    <>
      <button type="button" className="wide" onClick={add}>Add to Home Screen</button>
      {open && (
        <Sheet title="Add to Home Screen" onClose={() => setOpen(false)}>
          <div className="app-preview">
            {/* A plain image: it is already the right size. */}
            <img src="/icon-192.png" alt="" width={64} height={64} />
            <p><b>Hollyassist</b><br />Opens full screen, like an app.</p>
          </div>
          {way === "iphone" ? <IphoneSteps /> : <AndroidSteps />}
          <p className="quiet">The first time you open it, you may need to log in once more.</p>
        </Sheet>
      )}
    </>
  );
}

function IphoneSteps() {
  return (
    <>
      <ol className="steps">
        <li>
          <span>Tap <b>Share</b> <ShareIcon /> in Safari. If you can’t see it, tap <b>•••</b> first.</span>
        </li>
        <li><span>Scroll down and tap <b>Add to Home Screen</b>.</span></li>
        <li><span>Tap <b>Add</b>. If you see <b>Open as Web App</b>, leave it on.</span></li>
      </ol>
      <p className="quiet">Not there? Open this page in Safari, then try again.</p>
    </>
  );
}

function AndroidSteps() {
  return (
    <>
      <ol className="steps">
        <li><span>Tap the menu <b>⋮</b> in your browser.</span></li>
        <li><span>Tap <b>Add to Home screen</b> or <b>Install app</b>.</span></li>
        <li><span>Tap <b>Install</b> or <b>Add</b>.</span></li>
      </ol>
      <p className="quiet">Not there? Open this page in Chrome, then try again.</p>
    </>
  );
}

const ShareIcon = () => (
  <svg className="share-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 15V3m-4 4 4-4 4 4M8 10H5.5v11h13V10H16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
