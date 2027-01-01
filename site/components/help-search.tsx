"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { search } from "../content/help";
import { Icon } from "./icons";

/** Searches on the reader's own device, so nothing typed here is sent anywhere. Shows "children" until something is typed. */
export function HelpSearch({ children }: { children?: ReactNode }) {
  const [typed, setTyped] = useState("");
  // So that a search can be linked to, and is still there after going back.
  useEffect(() => setTyped(new URLSearchParams(location.search).get("q") ?? ""), []);
  const change = (value: string) => {
    setTyped(value);
    history.replaceState(history.state, "", value.trim() ? `?q=${encodeURIComponent(value)}` : location.pathname);
  };
  const found = search(typed);
  return (
    <>
      <div className="search" role="search">
        <Icon name="search" />
        <input type="search" aria-label="Search the help centre" placeholder="Try “split” or “password”" value={typed} onChange={(e) => change(e.target.value)} />
      </div>
      <div className="wrap">
        {typed.trim() ? (
          <section className="results" aria-live="polite">
            <h2>{found.length ? `${found.length} ${found.length === 1 ? "article" : "articles"}` : `Nothing found for “${typed.trim()}”`}</h2>
            {!found.length && <p>Try a single word, or <Link href="/contact">ask us</Link>.</p>}
            <ul>{found.map((a) => <li key={a.slug}><Link href={`/help/${a.slug}`}><b>{a.title}</b><span>{a.summary}</span></Link></li>)}</ul>
          </section>
        ) : children}
      </div>
    </>
  );
}
