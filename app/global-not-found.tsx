import type { Metadata } from "next";
import Link from "next/link";
import { Top } from "@/site/components/parts";
import { Shell } from "@/site/shell";

export const metadata: Metadata = { title: "Page not found | Hollyassist", robots: { index: false } };

export default function NotFound() {
  return (
    <Shell>
      <Top title="We can’t find that page">
        <p className="lead">The address may have a typing mistake, or the page may have moved.</p>
        <div className="actions"><Link className="button" href="/">Go to the front page</Link><Link className="button light" href="/help">Search the help centre</Link></div>
      </Top>
    </Shell>
  );
}
