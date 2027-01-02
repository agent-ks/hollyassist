"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { analyticsChoice, CHOICE_CHANGED, trackPage } from "@/lib/analytics";

/** Counts each screen that is opened, once analytics is accepted. In both layouts. */
export function PageViews({ app = false }: { app?: boolean }) {
  const path = usePathname();
  useEffect(() => {
    const count = () => trackPage(path, app);
    count();
    // The choice was changed in another tab: no screen was opened here, but Google must stop here too.
    const other = () => analyticsChoice() !== "yes" && trackPage(path, app);
    window.addEventListener(CHOICE_CHANGED, count);
    window.addEventListener("storage", other);
    return () => {
      window.removeEventListener(CHOICE_CHANGED, count);
      window.removeEventListener("storage", other);
    };
  }, [path, app]);
  return null;
}
