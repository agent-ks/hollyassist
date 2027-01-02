"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { CHOICE_CHANGED, trackPage } from "@/lib/analytics";

/** Counts each screen that is opened, once analytics is accepted. In both layouts. */
export function PageViews({ app = false }: { app?: boolean }) {
  const path = usePathname();
  useEffect(() => {
    const count = () => trackPage(path, app);
    count();
    window.addEventListener(CHOICE_CHANGED, count);
    return () => window.removeEventListener(CHOICE_CHANGED, count);
  }, [path, app]);
  return null;
}
