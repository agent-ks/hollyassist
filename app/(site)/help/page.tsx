import Link from "next/link";
import { HelpSearch } from "@/site/components/help-search";
import { Facts, Questions, Top } from "@/site/components/parts";
import { ARTICLES, CATEGORIES } from "@/site/content/help";
import { seo, trail } from "@/site/seo";

export const metadata = seo("/help", "Help centre: guides and answers", "Search short guides to Hollyassist: create a trip, invite families, share checklists, split expenses, settle up and manage your account.");

export default function Help() {
  return (
    <>
      <Facts data={trail(["Home", "/"], ["Help centre", "/help"])} />
      <div className="help-home">
        <Top title="How can we help?" />
        <HelpSearch>
          <div className="topics">
            {CATEGORIES.map((category) => (
              <section key={category}>
                <h2>{category}</h2>
                <ul>{ARTICLES.filter((a) => a.category === category).map((a) => <li key={a.slug}><Link href={`/help/${a.slug}`}>{a.title}</Link></li>)}</ul>
              </section>
            ))}
            <section className="ask"><h2>Can’t find it?</h2><p>Tell us what you’re trying to do and we’ll help.</p><Link className="button" href="/contact">Contact us</Link></section>
          </div>
          <section className="help-faq" id="faq"><h2>Common questions</h2><Questions /></section>
        </HelpSearch>
      </div>
    </>
  );
}
