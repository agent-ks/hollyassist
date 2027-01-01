import Link from "next/link";
import type { ReactNode } from "react";
import { FAQ } from "../content/faq";

/** The top of every page except the front page. */
export const Top = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="top"><div className="wrap"><h1>{title}</h1>{children}</div></div>
);

export const Questions = ({ most = FAQ.length }: { most?: number }) => (
  <div className="faq">
    {FAQ.slice(0, most).map(({ question, answer }) => (
      <details key={question} name="faq"><summary>{question}</summary><p>{answer}</p></details>
    ))}
  </div>
);

/** The last thing on most pages. */
export const Start = () => (
  <section className="start">
    <div className="wrap" data-reveal>
      <h2>Start with your next trip</h2>
      <p>It takes about a minute to set up, and it’s free.</p>
      <div className="actions"><a className="button sun" href="/signup">Create a trip</a><Link className="button ghost" href="/help">Visit the help centre</Link></div>
    </div>
  </section>
);

/** Facts for search engines, in the form they read. "<" is escaped so that no text can end the script. */
export const Facts = ({ data }: { data: object }) => (
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c") }} />
);
