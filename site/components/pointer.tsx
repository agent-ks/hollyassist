"use client";
import { useEffect } from "react";

/**
 * Tells the styles where the mouse is, as --x and --y from -1 to 1, inside each part marked data-pointer. Only for a real
 * mouse, and not for people who prefer less motion. Without it everything simply stays still.
 */
export function Pointer() {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    let part: HTMLElement | null = null;
    let waiting = 0;
    let at = { x: 0, y: 0 };
    const draw = () => {
      waiting = 0;
      if (!part) return;
      const box = part.getBoundingClientRect();
      part.style.setProperty("--x", (((at.x - box.left) / box.width) * 2 - 1).toFixed(3));
      part.style.setProperty("--y", (((at.y - box.top) / box.height) * 2 - 1).toFixed(3));
    };
    const move = (e: PointerEvent) => {
      const now = (e.target as Element).closest?.<HTMLElement>("[data-pointer]") ?? null;
      if (part && part !== now) for (const name of ["--x", "--y"]) part.style.removeProperty(name);
      part = now;
      at = { x: e.clientX, y: e.clientY };
      if (part) waiting ||= requestAnimationFrame(draw);
    };
    document.addEventListener("pointermove", move, { passive: true });
    return () => {
      document.removeEventListener("pointermove", move);
      cancelAnimationFrame(waiting);
    };
  }, []);
  return null;
}
