import Link from "next/link";
import { notFound } from "next/navigation";
import { Facts } from "@/site/components/parts";
import { Rich } from "@/site/components/rich";
import { article, ARTICLES, type Block } from "@/site/content/help";
import { seo, trail } from "@/site/seo";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => ARTICLES.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props) {
  const a = article((await params).slug);
  return a ? seo(`/help/${a.slug}`, a.title, `${a.summary} A short guide from the Hollyassist help centre.`) : {};
}

function Part({ block }: { block: Block }) {
  if (typeof block === "string") return <p><Rich text={block} /></p>;
  if ("heading" in block) return <h2>{block.heading}</h2>;
  if ("tip" in block) return <p className="tip"><Rich text={block.tip} /></p>;
  if ("steps" in block) return <ol>{block.steps.map((s) => <li key={s}><Rich text={s} /></li>)}</ol>;
  return <ul>{block.list.map((s) => <li key={s}><Rich text={s} /></li>)}</ul>;
}

export default async function HelpArticle({ params }: Props) {
  const a = article((await params).slug);
  if (!a) notFound();
  const related = ARTICLES.filter((x) => x.category === a.category && x.slug !== a.slug);
  return (
    <div className="wrap article-page">
      <Facts data={trail(["Home", "/"], ["Help centre", "/help"], [a.title, `/help/${a.slug}`])} />
      <article className="prose">
        <nav aria-label="You are here"><Link href="/help">Help centre</Link> › {a.category}</nav>
        <h1>{a.title}</h1>
        <p className="lead">{a.summary}</p>
        {a.body.map((block, i) => <Part key={i} block={block} />)}
      </article>
      <aside>
        {related.length > 0 && <><h2>More in {a.category.toLowerCase()}</h2><ul>{related.map((x) => <li key={x.slug}><Link href={`/help/${x.slug}`}>{x.title}</Link></li>)}</ul></>}
        <h2>Still stuck?</h2>
        <p><Link href="/contact">Send us a message</Link> and we’ll help.</p>
      </aside>
    </div>
  );
}
