"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "./logo";

const MENU = [["Features", "/features"], ["How it works", "/#how"], ["Pricing", "/pricing"], ["Help", "/help"], ["About", "/about"], ["Contact", "/contact"]];

export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const look = () => setScrolled(scrollY > 8);
    look();
    addEventListener("scroll", look, { passive: true });
    return () => removeEventListener("scroll", look);
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", close);
    document.body.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", close);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className={`header ${scrolled || open ? "solid" : ""}`}>
      <div className="wrap">
        <Link href="/" aria-label="Hollyassist home" onClick={() => setOpen(false)}><Logo /></Link>
        <nav id="menu" className={open ? "open" : ""} aria-label="Main">
          {MENU.map(([name, href]) => (
            <Link key={href} href={href} aria-current={path === href || (href !== "/" && path.startsWith(`${href}/`)) ? "page" : undefined} onClick={() => setOpen(false)}>{name}</Link>
          ))}
          <a className="button" href="/signup">Sign up free</a>
        </nav>
        {/* Plain links: the app is a separate page with its own styles. */}
        <a className="log-in" href="/login">Log in</a>
        <a className="button small" href="/signup">Sign up free</a>
        <button type="button" className={`burger ${open ? "open" : ""}`} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
          <i /><i />
        </button>
      </div>
    </header>
  );
}
