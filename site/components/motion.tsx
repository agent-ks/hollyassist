"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Eases each part marked data-reveal into place as it is scrolled to. Parts are hidden only by this, and only while they are
 * below the screen, so without it, or for a search engine, the whole page is there to read.
 */
export function Motion() {
  const path = usePathname();
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        target.classList.remove("waiting");
        seen.unobserve(target);
      }
    }, { rootMargin: "0px 0px -8% 0px" });
    for (const part of document.querySelectorAll("[data-reveal]")) {
      if (part.getBoundingClientRect().top < innerHeight) continue;
      part.classList.add("waiting");
      seen.observe(part);
    }
    return () => seen.disconnect();
  }, [path]);
  return null;
}
